# Support

## Obtenir de l'aide

- **Dans l'application** : ouvre l'onglet **🛟 Support**, choisis le type de demande (bug, problème d'utilisation, suggestion ou question), décris ce qui se passe et envoie.
- **Sur GitHub** : ouvre une demande dans les [Issues du projet](https://github.com/TITI14ONI/Pornhub-Video-Organizer/issues). Elle sera publique : n'y mets aucune donnée personnelle.
- **Faille de sécurité** : n'utilise ni le formulaire ni les Issues. Suis les consignes de [SECURITY.md](./SECURITY.md).

Il n'y a pas de délai de réponse garanti. Les demandes sont examinées selon leur impact et le temps disponible.

## Ce qui est envoyé

| Donnée | Quand |
| --- | --- |
| Type, titre et message | Toujours (ce que tu écris) |
| Contact (e-mail ou pseudo) | Seulement si tu le renseignes; sert uniquement à te répondre |
| Version de l'application et système (par exemple `win32 x64`) | Toujours |
| Informations techniques | **Seulement si tu coches la case**; tu vois le texte exact avant l'envoi |

Les informations techniques contiennent : la version de l'application, d'Electron et de Node.js, le système, quelques réglages sans donnée personnelle (par exemple « VPN : Opera GX », « source : auto »), le nombre de vidéos dans tes listes, et les derniers avertissements et erreurs. Elles sont nettoyées avant l'envoi : les chemins de ton dossier personnel (et donc ton nom d'utilisateur), les liens, les adresses e-mail et les titres de vidéos sont retirés. Tu peux relire et vérifier ce texte avant d'envoyer.

## Ce qui n'est jamais envoyé

- Le contenu de tes listes (liens, titres, chaînes, tags), ni ton historique de visionnage.
- Ton nom d'utilisateur Windows, ton pays, ou les mots que tu as choisi d'exclure.
- Ton profil Opera GX, tes mots de passe ou toute autre donnée de navigation.

## Où et combien de temps

Les demandes sont stockées sur un service tiers (Supabase), dans une base où l'application peut seulement **écrire** : elle ne peut rien lire ni modifier. Seul le mainteneur peut consulter les demandes, pour améliorer l'application. Elles sont conservées le temps nécessaire pour les traiter.

Pour demander la suppression d'une demande, ouvre une issue **sans information personnelle** en indiquant son titre et sa date d'envoi.

## Limites anti-abus

Pour éviter les envois en rafale, l'application limite les demandes à **une par minute et cinq par jour**. Si le service est indisponible ou si tu as atteint la limite, utilise les Issues GitHub.

## Versions compilées depuis les sources

Le service de support n'est pas inclus dans le dépôt : sans fichier de configuration, l'onglet Support reste visible mais l'envoi est désactivé, et un bouton renvoie vers les Issues GitHub. Les exécutables publiés par le mainteneur incluent ce service.
