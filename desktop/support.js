// Support : validation, anonymisation et envoi des demandes (bugs, problèmes, suggestions, questions).
// Fonctions "pures" (aucune dépendance à Electron) : testables avec Node seul.
//
// Les demandes sont envoyées à une base Supabase configurée dans desktop/support.config.json (fichier
// ignoré par Git). Côté base, le public peut seulement ÉCRIRE : il ne peut ni lire ni modifier (voir support/schema.sql).

import fs from "node:fs";

export const REPORT_KINDS = ["bug", "probleme", "suggestion", "question"];

export const LIMITS = {
    titleMin: 3, titleMax: 120,
    messageMin: 10, messageMax: 4000,
    contactMax: 200,
    diagnosticMax: 8000
};

export const COOLDOWN_MS = 60_000; // délai minimal entre deux envois
export const MAX_PER_DAY = 5;      // envois maximum par 24 h

// Caractères de contrôle (on garde la tabulation et les retours à la ligne)
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const singleLine = value => String(value ?? "").replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim();
const multiLine = value => String(value ?? "").replace(CONTROL_CHARS, "").replace(/\r\n?/g, "\n").trim();

/* ========== CONFIGURATION DU SERVICE ========== */

// Lit support.config.json : { "url": "https://xxxx.supabase.co", "anonKey": "..." }
// Renvoie null si le fichier est absent ou invalide (le support est alors désactivé).
export function loadSupportConfig(paths, readFile = fs.readFileSync) {
    for (const file of paths) {
        let raw;
        try {
            raw = JSON.parse(readFile(file, "utf8"));
        } catch {
            continue;
        }

        try {
            const url = new URL(String(raw?.url ?? ""));
            const anonKey = String(raw?.anonKey ?? "").trim();
            if (url.protocol !== "https:" || anonKey.length < 20 || /^(votre|ton|your|xxx|colle)/i.test(anonKey)) continue;
            return { url: url.origin, anonKey };
        } catch {
            continue;
        }
    }
    return null;
}

/* ========== ANONYMISATION ========== */

// Retire ce qui pourrait identifier la personne ou révéler ce qu'elle regarde.
// Best effort : l'utilisateur voit de toute façon le texte exact avant l'envoi.
export function redact(text) {
    return String(text ?? "")
        // liens (vidéos, fichiers locaux contenant le nom d'utilisateur…)
        .replace(/\b(?:https?|file):\/\/[^\s"'<>)\]]+/gi, "[lien]")
        // dossier personnel Windows : C:\Users\Nom (le nom peut contenir des espaces) puis tout le reste du chemin
        .replace(/([A-Za-z]):[\\/]+Users[\\/]+[^\\/:"'<>|\r\n]+(?:[\\/][^\\/:"'<>|\r\n]*)*/gi, (_m, drive) => `${drive}:\\Users\\<utilisateur>\\…`)
        // dossier personnel macOS / Linux
        .replace(/\/(?:Users|home)\/[^\/\s"'<>|:]+(?:\/[^\s"'<>|:]*)*/g, "/<utilisateur>/…")
        // adresses e-mail
        .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[e-mail]")
        // titres de vidéos cités entre « »
        .replace(/«[^»]*»/g, "«…»")
        // longues chaînes ressemblant à des clés ou des jetons
        .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[…]");
}

/* ========== INFORMATIONS TECHNIQUES (facultatives) ========== */

const safeToken = (value, max = 24) => String(value ?? "?").replace(/[^\w.\- ]/g, "").slice(0, max) || "?";

// Texte joint à la demande si l'utilisateur coche la case. Il le voit AVANT l'envoi.
// Volontairement absent : chemins, pays, mots exclus, titres, liens, contenu des listes.
export function buildDiagnostic({ appVersion, electron, node, platform, config = {}, counts = {}, logs = [] } = {}) {
    const lines = [
        `Application : ${safeToken(appVersion)}`,
        `Système : ${redact(platform).slice(0, 80)}`,
        `Electron : ${safeToken(electron)} · Node : ${safeToken(node)}`,
        "Réglages : " + [
            `restreint=${safeToken(config.restricted)}`,
            `vpn=${safeToken(config.vpn)}`,
            `source=${safeToken(config.source)}`,
            `opera=${config.operaInstalled === "yes" ? "oui" : "non"}`,
            `pages=${safeToken(config.pages)}`,
            `avis=${safeToken(config.ask)}`,
            `ordre=${safeToken(config.order)}`
        ].join(" · "),
        `Bibliothèque : ${Number(counts.liked) || 0} aimées · ${Number(counts.disliked) || 0} refusées`
    ];

    const messages = (Array.isArray(logs) ? logs : [])
        .filter(entry => entry && (entry.level === "warn" || entry.level === "error"))
        .slice(-40)
        .map(entry => `[${entry.level}] ${redact(String(entry.message ?? "")).replace(/\s+/g, " ").slice(0, 300)}`);

    lines.push("", messages.length ? "Derniers avertissements et erreurs :" : "Aucun avertissement ni erreur récents.", ...messages);
    return lines.join("\n").slice(0, LIMITS.diagnosticMax);
}

/* ========== VALIDATION ========== */

// Mêmes règles que la base de données (voir support/schema.sql) : on prévient l'utilisateur avant l'envoi.
export function validateReport(input = {}) {
    const kind = REPORT_KINDS.includes(input.kind) ? input.kind : null;
    if (!kind) return { ok: false, error: "Choisis un type de demande." };

    const title = singleLine(input.title);
    if (title.length < LIMITS.titleMin) return { ok: false, error: `Le titre doit faire au moins ${LIMITS.titleMin} caractères.` };
    if (title.length > LIMITS.titleMax) return { ok: false, error: `Le titre est trop long (${LIMITS.titleMax} caractères maximum).` };

    const message = multiLine(input.message);
    if (message.length < LIMITS.messageMin) return { ok: false, error: `Décris ta demande en au moins ${LIMITS.messageMin} caractères.` };
    if (message.length > LIMITS.messageMax) return { ok: false, error: `Le message est trop long (${LIMITS.messageMax} caractères maximum).` };

    const contact = singleLine(input.contact);
    if (contact.length > LIMITS.contactMax) return { ok: false, error: `Le contact est trop long (${LIMITS.contactMax} caractères maximum).` };

    // Les informations techniques sont re-nettoyées ici, quoi qu'envoie l'interface
    const diagnostic = redact(multiLine(input.diagnostic)).slice(0, LIMITS.diagnosticMax);

    return {
        ok: true,
        report: { kind, title, message, contact: contact || null, diagnostic: diagnostic || null }
    };
}

/* ========== LIMITES ANTI-ABUS ========== */

export function checkLimits(history, now = Date.now(), { cooldownMs = COOLDOWN_MS, perDay = MAX_PER_DAY } = {}) {
    const times = (Array.isArray(history) ? history : []).map(item => Date.parse(item?.at)).filter(Number.isFinite);

    const last = Math.max(0, ...times);
    if (now - last < cooldownMs) {
        const seconds = Math.ceil((cooldownMs - (now - last)) / 1000);
        return { ok: false, error: `Patiente ${seconds} s avant d'envoyer une autre demande.` };
    }

    const today = times.filter(time => now - time < 24 * 60 * 60 * 1000).length;
    if (today >= perDay) {
        return { ok: false, error: `Tu as déjà envoyé ${perDay} demandes aujourd'hui. Réessaie demain, ou utilise les Issues GitHub.` };
    }
    return { ok: true };
}

/* ========== ENVOI ========== */

const NETWORK_HINTS = [
    [/^(ENOTFOUND|EAI_AGAIN)$/, "Adresse du serveur introuvable : vérifie ta connexion Internet."],
    [/^(ECONNREFUSED|ETIMEDOUT|ECONNRESET|EHOSTUNREACH|ENETUNREACH|UND_ERR_CONNECT_TIMEOUT)$/, "Connexion impossible ou bloquée (pare-feu, antivirus, VPN ?)."],
    [/^(CERT_|UNABLE_TO_|DEPTH_ZERO|SELF_SIGNED|ERR_TLS)/, "Certificat de sécurité refusé (antivirus ou réseau qui inspecte HTTPS ?)."]
];

// POST vers l'API REST de Supabase avec la clé "anon" (publique, limitée à l'écriture par les règles de la base)
export async function sendReport(config, row, fetchImpl = fetch) {
    let response;
    try {
        response = await fetchImpl(`${config.url}/rest/v1/reports`, {
            method: "POST",
            headers: {
                "apikey": config.anonKey,
                // Les anciennes clés (JWT, "eyJ…") se présentent aussi en Bearer ; les nouvelles clés (sb_publishable_…) non
                ...(config.anonKey.startsWith("eyJ") ? { "Authorization": `Bearer ${config.anonKey}` } : {}),
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(row),
            signal: AbortSignal.timeout(15000)
        });
    } catch (error) {
        if (error?.name === "TimeoutError") {
            return { ok: false, retryable: true, error: "Le serveur de support ne répond pas (délai dépassé). Réessaie plus tard." };
        }

        // Le code technique (ENOTFOUND, ECONNREFUSED…) aide à comprendre la cause quand on le signale
        const code = String(error?.cause?.code ?? error?.code ?? "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 40);
        const hint = NETWORK_HINTS.find(([pattern]) => pattern.test(code))?.[1] ?? "Vérifie ta connexion Internet.";
        return {
            ok: false,
            retryable: true,
            code,
            error: `Impossible de joindre le serveur de support${code ? ` (${code})` : ""}. ${hint}`
        };
    }

    if ([200, 201, 204].includes(response.status)) return { ok: true };

    let detail = "";
    try { detail = (await response.text()).slice(0, 300); } catch { /* corps illisible */ }

    if (response.status === 429 || /throttle/i.test(detail)) {
        return { ok: false, retryable: true, error: "Le support reçoit beaucoup de demandes en ce moment. Réessaie dans quelques minutes." };
    }
    if (response.status === 401 || response.status === 403) {
        return { ok: false, retryable: false, error: "Le service de support est mal configuré (accès refusé). Utilise les Issues GitHub en attendant." };
    }
    if (response.status === 400 || response.status === 422) {
        return { ok: false, retryable: false, error: "Le serveur a refusé le message (format ou longueur invalide)." };
    }
    if (response.status >= 500) {
        return { ok: false, retryable: true, error: "Le service de support est momentanément indisponible. Réessaie plus tard." };
    }
    return { ok: false, retryable: false, error: `Envoi impossible (code ${response.status}).` };
}
