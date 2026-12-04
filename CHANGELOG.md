# Changelog

## [V.1.1.0]

### Ajouté

- **Filtres du mode hasard**
  - Choix de la liste à parcourir : toutes, aimées ou refusées.
  - Filtre selon l'état de visionnage : pas encore regardées, déjà regardées ou toutes.
  - Recherche dans le titre, le nom de la chaîne et les tags, dans l'application comme en terminal.
- **Paramètres réorganisés**
  - Réglages dédiés pour les préférences de tri et les filtres par défaut du hasard.
  - Option pour demander confirmation avant de supprimer une vidéo.
  - Bouton pour relancer l'assistant et modifier la source, Opera GX ou le VPN.
- **Support intégré** : un bouton « 🛟 Support » dans l'application permet d'envoyer un bug, un problème d'utilisation, une suggestion ou une question au mainteneur.
  - Les informations techniques sont facultatives et affichées avant l'envoi; elles ne contiennent ni chemin de fichier, ni lien, ni titre de vidéo, ni contenu des listes.
  - Limites anti-abus : un envoi par minute et cinq par jour; renvoi vers les Issues GitHub si le service n'est pas disponible.
  - Les demandes sont stockées dans une base Supabase où le public peut seulement écrire, jamais lire.
  - Historique local des demandes envoyées.
- **Mini site de support local** (dossier `support/`, non publié sur GitHub) : télécharge les nouvelles demandes, les affiche avec statut et notes, et permet de les copier pour les analyser.
- Documentation : `SUPPORT.md`.

### Corrigé et fiabilisé

- Opera GX : le mode hasard réessaie certaines navigations interrompues dans le même onglet et s'arrête après plusieurs échecs consécutifs pour éviter de multiplier les onglets.
- La préparation de l'onglet Opera ne bloque plus l'ouverture en attendant la fermeture complète des onglets de démarrage; un délai maximal est appliqué si le navigateur ne répond pas.
- Les identifiants envoyés pour déplacer ou supprimer une vidéo sont vérifiés strictement.
- Correction d'un chemin d'import erroné du module de support qui empêchait l'application de démarrer.

## [Première version — V.1.0.0]

### Ajouté

- **Deux modes d'utilisation**
  - Outil en ligne de commande avec `npm start` pour le tri et `npm run random` pour le tirage au hasard.
  - Application de bureau Windows avec questionnaire de première ouverture, navigation et paramètres.
- **Sources de vidéos**
  - Pornhub consulté dans Opera GX, avec ou sans recherche, et possibilité d'utiliser son VPN intégré.
  - `pornhub.js` comme solution sans navigateur pour les recherches par mots-clés.
  - Sélection automatique de la source selon la configuration et Opera GX disponible.
- **Tri et apprentissage**
  - Recherche par mots-clés ou parcours des listes générales par tendance, vues, note ou date.
  - Réglage du nombre de pages, du nombre d'avis demandés et des mots à exclure.
  - Classement manuel avec 👍, 👎 ou passer; raccourcis clavier dans l'application.
  - Classement automatique à partir des titres, tags et chaînes, après collecte d'avis positifs et négatifs.
  - Conservation des listes « Aimées » et « Refusées » dans `liked.json` et `disliked.json`.
- **Mode hasard**
  - Tirage parmi les vidéos enregistrées, avec option d'inclure celles déjà regardées.
  - Questions pour indiquer si la vidéo a été regardée et si elle plaît; mise à jour des réponses et déplacement entre les listes si nécessaire.
  - Dans l'application, ouverture successive des vidéos dans un seul onglet Opera GX.
- **Bibliothèque**
  - Affichage séparé des vidéos aimées et refusées.
  - Filtrage par titre, chaîne et tags; tri par date ou titre.
  - Déplacement d'une vidéo d'une liste à l'autre et suppression.
- **Configuration et données**
  - Questionnaire avec questions conditionnelles sur l'âge légal, la source, Opera GX, les restrictions régionales et le VPN.
  - Paramètres modifiables, détection et sélection du chemin d'Opera GX, et résumé de la configuration active.
  - Détection et import des anciennes sauvegardes, fusion sans doublons.
  - Configuration et listes de l'application conservées localement; aucune vidéo n'est téléchargée.

### Corrigé et fiabilisé

- Les fichiers JSON vides sont lus comme des listes vides.
- Les boutons d'ouverture utilisent Opera GX configuré dans les paramètres.
- Le mode hasard réutilise une seule fenêtre et un seul onglet pour naviguer entre les vidéos.
- Les navigations lentes d'Opera sont mieux tolérées; les vidéos qui ne s'ouvrent pas peuvent être ignorées.
- Les lectures de page réessaient après une navigation qui détruit le contexte JavaScript.
- Les images, médias et polices nécessaires aux pages consultées dans Opera ne sont pas bloqués.
- Les erreurs de récupération de page sont signalées comme des échecs plutôt que comme une fin normale du tri.

### Limites connues

- Opera GX doit être installé séparément pour les fonctions qui l'utilisent.
- La version de Pornhub via `pornhub.js` nécessite une recherche par mots-clés et fournit moins de métadonnées.
- Les exécutables Windows ne sont pas signés; Windows peut donc afficher un avertissement de sécurité.
