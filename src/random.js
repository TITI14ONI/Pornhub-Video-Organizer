// Usage :
//   npm run random            -> une vidéo au hasard parmi celles que tu n'as pas encore regardées
//   npm run random -- --all   -> une vidéo au hasard parmi toutes (même déjà regardées)
//   --json                    -> sortie lisible par une machine (utilisé par l'application de bureau)
//   --loop                    -> enchaîne les tirages (utilisé par l'application de bureau)
//
// Pose deux questions : "Tu l'as regardée ?" puis "Ça te plaît ?".
// Les réponses sont enregistrées dans la vidéo : "vu" (true/false) et "plait" (true/false).
// Si "Ça te plaît ?" contredit le fichier où elle était rangée, elle est déplacée dans l'autre.
// Ton avis remplace celui du tri automatique ("auto": false) : la vidéo compte désormais dans tes avis donnés.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { parseArgs } from "node:util";
import { launchOpera, navigateOperaPage } from "./opera.js";

const LIKED_FILE = "liked.json";
const DISLIKED_FILE = "disliked.json";

const { values } = parseArgs({
    options: {
        all: { type: "boolean", default: false },
        loop: { type: "boolean", default: false },
        json: { type: "boolean", default: false },
        list: { type: "string", default: "all" },
        watched: { type: "string", default: "unwatched" },
        query: { type: "string", default: "" }
    }
});
const JSON_MODE = values.json;
const listFilter = ["all", "liked", "disliked"].includes(values.list) ? values.list : "all";
const watchedFilter = values.all
    ? "all"
    : ["unwatched", "watched", "all"].includes(values.watched) ? values.watched : "unwatched";
const queryFilter = values.query.trim().toLocaleLowerCase("fr");
let browser = null;
let operaPage = null;
const closingPages = new WeakSet();

const emit = event => process.stdout.write(JSON.stringify(event) + "\n");

function logOperaWarning(message) {
    if (JSON_MODE) emit({ type: "log", level: "warn", message });
    else console.warn(message);
}

function closeOperaPage(page) {
    if (!page || page === operaPage || page.isClosed() || closingPages.has(page)) return;
    closingPages.add(page);
    void page.close().catch(error => {
        if (browser?.isConnected()) {
            logOperaWarning(`Impossible de fermer un onglet Opera GX inattendu : ${error.message}`);
        }
    });
}

function closeUnexpectedPage(target) {
    if (target.type() !== "page") return;

    void target.page().then(page => closeOperaPage(page)).catch(error => {
        if (browser?.isConnected()) {
            logOperaWarning(`Impossible de fermer un onglet Opera GX inattendu : ${error.message}`);
        }
    });
}

function loadJson(file) {
    if (!fs.existsSync(file)) return [];
    try {
        const text = fs.readFileSync(file, "utf8").trim();
        if (!text) return [];
        const data = JSON.parse(text);
        if (!Array.isArray(data)) throw new Error("le fichier doit contenir une liste");
        return data;
    } catch (error) {
        const message = `Impossible de lire ${file} : ${error.message}`;
        if (JSON_MODE) emit({ type: "log", level: "error", message });
        else console.error(message);
        process.exit(1);
    }
}

function saveJson(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

const store = {
    [LIKED_FILE]: loadJson(LIKED_FILE),
    [DISLIKED_FILE]: loadJson(DISLIKED_FILE)
};

const rl = readline.createInterface({
    input: process.stdin,
    output: JSON_MODE ? undefined : process.stdout
});

// true = oui, false = non, null = quitter
async function askYesNo(id, question) {
    if (JSON_MODE) emit({ type: "question", id, text: question });
    const prompt = JSON_MODE ? "" : `${question} (o = oui, n = non, q = quitter) `;

    while (true) {
        const answer = (await rl.question(prompt)).trim().toLowerCase();
        if (["o", "oui", "y"].includes(answer)) return true;
        if (["n", "non"].includes(answer)) return false;
        if (answer === "q") return null;
    }
}

function getPool(previousLink, unavailableLinks) {
    const candidates = [];
    for (const file of [LIKED_FILE, DISLIKED_FILE]) {
        if (listFilter !== "all" && file !== `${listFilter}.json`) continue;
        for (const entry of store[file]) {
            const watched = entry.vu === true;
            if (watchedFilter === "unwatched" && watched) continue;
            if (watchedFilter === "watched" && !watched) continue;
            if (unavailableLinks.has(entry.lien)) continue;

            if (queryFilter) {
                const searchable = [
                    entry.titre || "",
                    entry.chaine || "",
                    ...(Array.isArray(entry.tag) ? entry.tag : [])
                ].join(" ").toLocaleLowerCase("fr");
                if (!searchable.includes(queryFilter)) continue;
            }

            candidates.push({ entry, file });
        }
    }

    return values.loop && previousLink
        ? candidates.filter(({ entry }) => entry.lien !== previousLink)
        : candidates;
}

function showEmptyMessage(hasAlternatives) {
    const message = hasAlternatives
        ? "Il n'y a pas d'autre vidéo à proposer avec ces filtres."
        : "Aucune vidéo ne correspond à ces filtres. Ajuste-les ou enregistre d'autres vidéos.";
    if (JSON_MODE) {
        emit({ type: "empty", message });
    } else {
        console.log(message);
        console.log(`Lance d'abord "npm start" pour en sauvegarder, ou ajuste les filtres pour inclure d'autres vidéos.`);
    }
}

async function openVideoInOpera(url) {
    let target;
    try {
        target = new URL(url);
    } catch {
        throw new Error("Le lien de la vidéo est invalide.");
    }

    const validHost = target.hostname === "pornhub.com" || target.hostname.endsWith(".pornhub.com");
    const viewkey = target.searchParams.get("viewkey") || "";
    if (target.protocol !== "https:" || !validHost || target.pathname !== "/view_video.php" || !/^[a-z0-9]+$/i.test(viewkey)) {
        throw new Error("Ce lien n'est pas une vidéo Pornhub valide.");
    }

    if (!browser?.isConnected()) {
        const executablePath = process.env.OPERA_PATH || "";
        if (!executablePath || !fs.existsSync(executablePath)) {
            throw new Error("Opera GX est introuvable. Vérifie son emplacement dans les paramètres.");
        }
        if (JSON_MODE) emit({ type: "status", message: "Ouverture d'Opera GX…" });
        browser = await launchOpera({
            executablePath,
            userDataDir: process.env.OPERA_PROFILE_DIR || path.resolve("opera-profile")
        });

        const startupTargets = [];
        let preparingTabs = true;
        browser.on("targetcreated", target => {
            if (preparingTabs) startupTargets.push(target);
            else closeUnexpectedPage(target);
        });

        if (JSON_MODE) emit({ type: "status", message: "Recherche de l'onglet Opera GX…" });
        const pages = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Opera GX ne répond pas pendant la préparation de l'onglet.")), 15000);
            browser.pages().then(result => {
                clearTimeout(timer);
                resolve(result);
            }, error => {
                clearTimeout(timer);
                reject(error);
            });
        });
        operaPage = pages.find(page => page.url() === "about:blank") || pages[0] || await browser.newPage();
        for (const page of pages) closeOperaPage(page);
        preparingTabs = false;
        for (const target of startupTargets) closeUnexpectedPage(target);
    }

    if (operaPage?.isClosed()) {
        throw new Error("L'onglet Opera GX a été fermé. Relance le mode hasard.");
    }

    if (JSON_MODE) emit({ type: "status", message: "Onglet Opera GX prêt, chargement de la vidéo…" });
    if (JSON_MODE) emit({ type: "status", message: "Ouverture de la vidéo dans Opera GX…" });
    const navigation = await navigateOperaPage(operaPage, target.href);
    if (navigation.timedOut) {
        if (JSON_MODE) {
            emit({
                type: "log",
                level: "warn",
                message: "Opera GX a atteint la vidéo, mais n'a pas confirmé la fin du chargement. La session continue."
            });
        }
    }
    await operaPage.bringToFront();
}

try {
    let previousLink = "";
    let consecutiveOpenFailures = 0;
    const unavailableLinks = new Set();
    while (true) {
        const pool = getPool(previousLink, unavailableLinks);
        if (pool.length === 0) {
            if (unavailableLinks.size && getPool("", unavailableLinks).length === 0) {
                const message = "Opera GX n'a pas pu ouvrir les autres vidéos disponibles. Vérifie ta connexion puis réessaie.";
                if (JSON_MODE) emit({ type: "empty", message, failed: true });
                else console.error(message);
            } else {
                showEmptyMessage(Boolean(previousLink && getPool("", unavailableLinks).length));
            }
            break;
        }

        const { entry, file: fromFile } = pool[Math.floor(Math.random() * pool.length)];
        if (values.loop) {
            try {
                await openVideoInOpera(entry.lien);
                consecutiveOpenFailures = 0;
            } catch (error) {
                unavailableLinks.add(entry.lien);
                const message = `Impossible d'ouvrir « ${entry.titre} » dans Opera GX : ${error.message}. J'essaie une autre vidéo.`;
                consecutiveOpenFailures++;
                logOperaWarning(message);

                const browserDisconnected = browser !== null && !browser.isConnected();
                const browserUnresponsive = /ne répond pas pendant la préparation de l'onglet/i.test(error.message);
                if (browserDisconnected || browserUnresponsive || consecutiveOpenFailures >= 3) {
                    const stopMessage = browserDisconnected
                        ? "Opera GX s'est fermé ou ne répond plus. Le mode hasard s'arrête pour éviter d'ouvrir d'autres fenêtres."
                        : browserUnresponsive
                        ? "Opera GX ne répond pas. Le mode hasard s'arrête; ferme Opera puis réessaie."
                        : "Trois vidéos de suite n'ont pas pu s'ouvrir. Le mode hasard s'arrête pour éviter de surcharger Opera GX; vérifie ta connexion puis réessaie.";
                    if (JSON_MODE) emit({ type: "empty", message: stopMessage, failed: true });
                    else console.error(stopMessage);
                    break;
                }
                continue;
            }
        }

        if (JSON_MODE) {
            emit({ type: "pick", entry, from: fromFile, poolSize: pool.length });
        } else {
            console.log(`\n${entry.titre}`);
            console.log(`  👁️ ${entry.vue || "?"}   👍 ${entry.like || "?"}`);
            if (entry.chaine) console.log(`  📺 ${entry.chaine}`);
            if (entry.tag?.length) console.log(`  🏷️ ${entry.tag.join(", ")}`);
            console.log(`  ${entry.lien}`);
            console.log(`  (rangée dans ${fromFile}${entry.auto ? ", triée automatiquement" : ""})\n`);
        }

        const watched = await askYesNo("watched", "Tu l'as regardée ?");
        if (watched === null) break;

        const likes = await askYesNo("likes", "Ça te plaît ?");
        if (likes === null) break;

        entry.vu = watched;
        entry.plait = likes;
        entry.auto = false; // c'est maintenant ton avis, plus celui du tri automatique

        const targetFile = likes ? LIKED_FILE : DISLIKED_FILE;
        const moved = targetFile !== fromFile;

        if (moved) {
            store[fromFile] = store[fromFile].filter(item => item !== entry);
            store[targetFile].push(entry);
            saveJson(targetFile, store[targetFile]); // d'abord l'arrivée : en cas de coupure, la vidéo n'est jamais perdue
            saveJson(fromFile, store[fromFile]);
        } else {
            saveJson(targetFile, store[targetFile]);
        }

        const everything = [...store[LIKED_FILE], ...store[DISLIKED_FILE]];
        const manualTotal = everything.filter(item => !item.auto).length;
        const autoLeft = everything.length - manualTotal;
        previousLink = entry.lien;

        if (JSON_MODE) {
            emit({ type: "saved", moved, from: fromFile, to: targetFile, entry, manualTotal, autoLeft });
        } else if (moved) {
            console.log(`\nDéplacée de ${fromFile} vers ${targetFile}.`);
        } else {
            console.log(`\nEnregistré dans ${targetFile}.`);
        }
        if (!JSON_MODE) {
            console.log(`Sauvegarde mise à jour : tu as validé ${manualTotal} vidéo(s) toi-même (${autoLeft} encore triée(s) automatiquement).`);
        }

        if (!values.loop) break;
    }
} catch (error) {
    const message = `Erreur du mode hasard : ${error.message}`;
    if (JSON_MODE) emit({ type: "log", level: "error", message });
    else console.error(message);
    process.exitCode = 1;
} finally {
    rl.close();
    if (browser?.isConnected()) await browser.close().catch(error => {
        const message = `Impossible de fermer Opera GX : ${error.message}`;
        if (JSON_MODE) emit({ type: "log", level: "error", message });
        else console.error(message);
        process.exitCode = 1;
    });
}