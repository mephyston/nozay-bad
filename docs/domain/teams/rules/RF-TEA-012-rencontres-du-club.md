# RF-TEA-012 : Les rencontres de toutes les équipes, pour tout le club

## 1. Description et Objectif Métier

Les adhérents ne voyaient que les rencontres de leurs propres équipes. Certains veulent savoir quand et où jouent les autres, pour venir les encourager. L'espace adhérent les annonce donc sur l'accueil le week-end, les liste dans une vue du calendrier, les propose en abonnement d'agenda, et le club les annonce par notification le matin d'un jour de match.

---

## 2. Domaine Fonctionnel

- **Domaine** : teams (lecture), composée dans `apps/api` avec les notifications et l'agenda
- **Agrégat / Entité clé** : `team_fixtures`, `championship_days`
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Ce qui se montre.** Pour chaque rencontre : l'équipe, le championnat, la journée, la date (heure comprise si le capitaine l'a saisie), l'adversaire et le gymnase. **Jamais la composition** : qui joue ne regarde que l'équipe (RF-TEA-011).

**Chaque rencontre de la journée.** Le régional et les vétérans jouent deux rencontres par journée (vétérans : « 1 ou 2 », art. 3.2) : chacune est une ligne. Un rang déclaré exempt (poule impaire) n'apparaît pas.

**Seulement ce qui est publié.** Un championnat dont les effectifs ne sont pas publiés n'a pas d'équipe pour les adhérents : ses rencontres n'apparaissent pas. Une équipe au repos ne joue pas et n'apparaît pas.

**La date.** Mêmes règles que pour les rencontres de l'adhérent : la date du capitaine fait foi, puis le jour commun fixé par le comité ; à défaut, seule la semaine est connue et la rencontre s'affiche « semaine du … ».

**Accueil.** Un encart « Jour de match » (« Week-end de match » du vendredi au dimanche) montre les rencontres **datées** du jour, ou du week-end du jour jusqu'au dimanche, rangées par jour. C'est un tableau d'affichage : une ligne par rencontre, l'heure en gros, l'équipe et son adversaire, la ville, un trait à la couleur de l'équipe ; « Mon équipe » sur la ligne de l'adhérent. Une rencontre se grise deux heures après son coup d'envoi (« Terminée ») sans disparaître. Pas de compte à rebours. L'encart disparaît quand il n'y a pas de rencontre. Chaque ligne mène à la journée de l'équipe.

**Calendrier.** La vue « Interclubs » montre par défaut **une grille du mois**, du lundi au dimanche ; flèches pour changer de mois, bascule « Liste » pour revenir à la liste des rencontres à venir. Le mois et l'affichage sont dans l'adresse. Sur la grille, chaque rencontre remplit sa case de la couleur de son équipe :
- **datée par le capitaine** : case pleine, heure et équipe ;
- **jour fixé par le comité, sans heure du capitaine** (vétérans) : case en pointillés, « heure à confirmer » ;
- **seule la semaine est connue** : bande hachurée sur les jours où le règlement fait jouer ce championnat — du lundi au vendredi en départemental mixte et masculin, samedi et dimanche en régional —, « date à confirmer ».

Les cases des équipes de l'adhérent sont cerclées ; une légende nomme les couleurs. Au téléphone, les cases deviennent des traits de couleur et la liste du mois suit la grille.

Chaque équipe a **sa** couleur, attribuée sur toutes les équipes de la saison, championnat par championnat puis par numéro : la 1 du régional et la 1 des vétérans n'ont plus la même, et publier un autre championnat ne repeint pas les équipes déjà affichées. Un seul champ « Équipe » filtre la vue ; le choix est dans l'adresse et retenu sur l'appareil. Dans la liste, les rencontres des équipes de l'adhérent gardent la carte pleine et le badge « Mon équipe ».

**Retour.** Ouvrir une rencontre depuis le calendrier ou l'accueil mène à la journée de l'équipe ; son bouton « Retour » ramène à la page d'où l'on vient. Arrivé par une notification ou un lien, il mène à l'équipe. L’onglet « Club » ne montre toujours que les rencontres de l’adhérent (RF-EVT-004). Un encart présente l'onglet une fois par appareil, sous le sélecteur de vue ; il se range dès que l'onglet a été ouvert ou sur « Plus tard ».

**Notification « Rencontres du club ».** Le matin d'un jour de match, avec les anniversaires, un seul message annonce les rencontres **datées** du jour, trois au plus dans le corps. Elle part si le club tient la rubrique Interclubs, à tous ceux qui ont activé les notifications ; la catégorie est active par défaut et chacun s'en désabonne. Un joueur y lit aussi la ligne de sa propre équipe.

**Abonnement d'agenda commun.** Une adresse unique, sans jeton, donne les rencontres datées de toutes les équipes. Elle ne porte rien de plus que la vue « Interclubs » et peut donc se partager. Elle se met à jour sous une heure. **Elle n'est plus proposée dans le panneau d'abonnement du calendrier** (décembre 2026) : le panneau ne parle que de l'agenda de l'adhérent. L'adresse reste servie pour qui s'y est abonné.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Les rencontres de toutes les équipes du club

  Scénario: Le week-end s'annonce dès le vendredi
    Étant donné une rencontre de l'équipe 2 le samedi à 20 h
    Quand un adhérent ouvre l'accueil le vendredi
    Alors l'encart « Week-end de match » montre l'équipe 2 sous « Samedi », à 20h00

  Scénario: Une rencontre sans date ne s'annonce pas sur l'accueil
    Étant donné une rencontre dont seule la semaine est connue
    Quand un adhérent ouvre l'accueil pendant cette semaine
    Alors elle n'apparaît pas dans l'encart « Jour de match »
    Mais elle figure dans la vue « Interclubs », « semaine du … »

  Scénario: La grille du mois
    Étant donné une rencontre du mixte datée par le capitaine le mercredi 9 décembre à 20 h
    Et une rencontre du mixte dont seule la semaine du 7 décembre est connue
    Quand un adhérent ouvre la vue « Interclubs » en décembre
    Alors la case du 9 décembre est remplie de la couleur de l'équipe, « 20h » et son nom
    Et une bande hachurée « date à confirmer » couvre du lundi 7 au vendredi 11

  Scénario: Le jour du comité sans heure
    Étant donné une journée vétérans fixée par le comité au dimanche 13 décembre
    Et un capitaine qui n'a pas saisi l'heure
    Quand un adhérent ouvre la grille de décembre
    Alors la case du 13 décembre porte la rencontre en pointillés, « heure à confirmer »

  Scénario: Revenir au calendrier
    Étant donné un adhérent sur la grille de décembre
    Quand il ouvre une rencontre puis appuie sur « Retour »
    Alors il retrouve la grille de décembre, et non la liste des équipes

  Scénario: Filtrer par équipe
    Étant donné la vue « Interclubs » du calendrier
    Quand l'adhérent choisit l'équipe 3
    Alors seules les rencontres de l'équipe 3 restent
    Et l'équipe 3 est de nouveau choisie à sa prochaine visite

  Scénario: Ni composition ni championnat non publié
    Étant donné un championnat dont les effectifs ne sont pas publiés
    Quand un adhérent ouvre la vue « Interclubs »
    Alors ses rencontres n'apparaissent pas
    Et aucune rencontre n'affiche de joueur

  Scénario: L'annonce du matin
    Étant donné quatre rencontres datées d'aujourd'hui
    Quand passe l'envoi du matin
    Alors un seul message « 4 équipes du club jouent aujourd'hui » part, qui en nomme trois
    Et un adhérent qui a décoché « Rencontres du club » ne le reçoit pas
```
