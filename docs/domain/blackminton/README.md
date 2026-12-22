# Domaine Métier : Blackminton (soirée à inscriptions et tournoi festif)

Le domaine **Blackminton** organise la soirée blackminton annuelle du club : du badminton en lumière noire, ouvert aux adhérents et aux externes, en deux phases :

- le **jeu libre**, de 17h30 à 20h ;
- le **tournoi par équipes**, de 20h à 22h30, juste après.

On s'inscrit à l'une, à l'autre ou aux deux, et l'on paie sur place. Le domaine couvre l'inscription, la constitution des équipes, l'accueil et le paiement, puis le déroulé du tournoi : poule unique, appariement au fil des matchs, finales de classement, scores et suivi en direct.

Trois applications s'appuient sur lui :

- **le portail** (`blackminton.nozaybad.fr`, app `apps/blackminton`), pour les joueurs : inscription, vœu du groupe, suivi public et écran projeté ;
- **l'admin**, pour les organisateurs, avec la permission « Organiser la soirée » : réglages, inscrits, accueil, formation des équipes, tournoi et scores ;
- **la caisse**, pour l'écran « Accueil » : c'est là qu'on accueille et encaisse, en espèces ou par SumUp. L'admin enregistre les mêmes paiements, en espèces seulement, y compris avec le rôle « Caissier·ère ».

**Rattachement à l'agenda.** Une soirée est un rendez-vous de l'agenda (domaine `events`) de catégorie « Soirée blackminton ». Le domaine ne garde que son identifiant. Le titre, la date et la publication sur le site restent ceux de l'agenda. C'est `apps/api` qui compose les deux domaines.

**Pas d'adhésion requise.** Le domaine ne dépend pas de `members`. Un joueur s'identifie par son courriel, sans compte. Il dépend d'`accounting` pour la synthèse comptable de clôture, comme la buvette.

**Hors v1 :** paiement en ligne et CGV, courriel de rappel, saisie des scores par les capitaines, palmarès, inscription de non-joueurs, autres soirées à thème.

---

## Dictionnaire de Données & Glossaire Métier

| Terme Métier | Définition & Contexte | Type / Exemple |
|---|---|---|
| **Soirée** | Une édition de la soirée blackminton, rattachée à un rendez-vous de l'agenda, avec ses propres réglages. | `Entity` |
| **Formule** | Ce à quoi le joueur s'inscrit : jeu libre, tournoi ou les deux. Chaque formule a son prix, réglé pour chaque soirée. | `Enum` (`free_play`, `tournament`, `both`) ; 500, 500, 800 centimes |
| **Niveau** | Le niveau déclaré par le joueur. Il est demandé dès que la formule comprend le tournoi et sert à équilibrer les équipes. | `Enum` (`beginner` = 1, `intermediate` = 2, `confirmed` = 3) |
| **Joueur** | Une personne inscrite à la soirée. En v1, toute inscription est celle d'un joueur. | `Entity` |
| **Inscripteur** | Le joueur adulte qui a saisi l'inscription d'un autre joueur. Le joueur qui s'inscrit lui-même est son propre inscripteur. | `Entity` (joueur) |
| **Groupe** | Un inscripteur et les joueurs qu'il a inscrits. On l'encaisse en une fois à l'accueil. | Vue |
| **Joueur mineur** | Joueur sans courriel, toujours inscrit par un adulte qui joue lui aussi. Il ne peut pas être capitaine. | Attribut du joueur |
| **Équipe** | De 3 à 6 joueurs inscrits au tournoi, avec un nom unique dans la soirée et, au lancement, un capitaine. | `Entity` |
| **Capitaine** | Le référent de l'équipe pendant la soirée, un adulte de l'équipe. L'outil le désigne d'office ; l'organisateur peut le changer. | Rôle |
| **Passe adhérent** | Le jeton à usage unique, valable deux minutes, par lequel l'espace adhérent atteste au portail l'adresse d'un adhérent connecté : il entre sans code. | `Entity` (empreinte seule) |
| **Aperçu de la formation** | La proposition de l'outil posée sur le tableau des équipes, ajustable au glisser-déposer, écrite seulement à la validation. | Vue |
| **Groupe** | L'inscripteur et ceux qu'il a inscrits (et ceux qu'un adulte ajouté inscrit à son tour) : au tournoi, ils jouent dans la même équipe. | Ensemble de joueurs |
| **Vœu du groupe** | Dès 3 joueurs du tournoi, le groupe joue « rien que nous » ou accepte d'être complété (par défaut). | `Enum` (`own`, `open`) |
| **Code d'équipe** | Identifiant interne de 6 caractères, fixé à la création. Les joueurs ne le voient pas. | `text` (6 caractères) |
| **Équipe complétable** | Équipe que l'organisateur peut compléter avec des joueurs en recherche d'équipe. Celle d'un groupe qui veut jouer seul ne l'est pas. | `boolean` |
| **Joueur en recherche d'équipe** | Joueur inscrit au tournoi que l'organisateur n'a pas encore placé dans une équipe. | État du joueur |
| **Clôture des inscriptions** | Le moment où les joueurs ne peuvent plus rien modifier eux-mêmes, par défaut la veille à minuit. Ensuite, seul l'organisateur modifie. | `datetime` |
| **Limite sur place** | L'heure jusqu'à laquelle l'organisateur ajoute des inscrits le jour même. C'est aussi l'heure de formation des équipes (19h45 par défaut). | `time` |
| **Caissier·ère** | Rôle de l'admin d'un bénévole de l'accueil : il voit les inscrits et encaisse en espèces, sans rien organiser. | Rôle (`caissier`) |
| **Paiement** | L'encaissement de la formule d'un joueur, en espèces, par SumUp ou offert. Il vaut pointage de présence. | `Enum` (`cash`, `sumup`, `offered`) |
| **Rotation** | Un créneau pendant lequel tous les terrains jouent un match chacun. Sa durée est celle d'un match (12 min par défaut). | Durée |
| **Poule** | La poule unique où toutes les équipes du tournoi se rencontrent, classée au taux de victoires puis au point-average. | `Entity` |
| **Appariement** | La création d'un match entre deux équipes libres de rang proche, dès qu'un score les libère : on n'attend pas les autres matchs. | Attribut du match (`round`) |
| **À suivre** | Un match apparié qui attend qu'un terrain se libère ; il n'a pas encore de numéro de terrain. | État du match |
| **Point-average** | Les points marqués moins les points encaissés en poule : il départage deux équipes au même taux de victoires. | Calcul |
| **Heure des finales** | Le moment où le tournoi passe aux finales de classement : aucun match de poule ne commence moins d'une durée de match avant. | `HH:MM` |
| **Finale de classement** | Après la poule, la rencontre de deux équipes voisines au classement (1ᵉʳ contre 2ᵉ, 3ᵉ contre 4ᵉ…). Elle donne le classement final. | Attribut du match |
| **Match** | Une rencontre en 21 points entre deux équipes, sur un terrain et à une rotation donnés. Seul le score final est enregistré. Le relais de joueurs tous les 7 points est une règle de terrain. | `Entity` |

---

## Règles fonctionnelles

- [RF-BLK-001 : La soirée et ses réglages](rules/RF-BLK-001-soiree-et-reglages.md)
- [RF-BLK-002 : Inscription et identification](rules/RF-BLK-002-inscription.md)
- [RF-BLK-003 : Les équipes](rules/RF-BLK-003-equipes.md)
- [RF-BLK-004 : Accueil, paiement et comptabilité](rules/RF-BLK-004-accueil-et-paiement.md)
- [RF-BLK-005 : Formation des équipes par l'organisateur](rules/RF-BLK-005-formation-des-equipes.md)
- [RF-BLK-006 : Le format du tournoi](rules/RF-BLK-006-format-du-tournoi.md)
- [RF-BLK-007 : Matchs, scores et suivi en direct](rules/RF-BLK-007-matchs-et-suivi.md)
- [RF-BLK-008 : Données personnelles et pages légales](rules/RF-BLK-008-donnees-et-pages-legales.md)

## Livraison

| Étape | Contenu | Échéance |
|---|---|---|
| 1 | RF-BLK-001 à 005, RF-BLK-008 | En production vers le 28/12/2026, ouverture des inscriptions le 02/01/2027 |
| 2 | RF-BLK-006 et 007 | Vers le 10/01/2027, avec un tournoi blanc en staging avant le 16/01 |

Si l'étape 2 n'est pas prête, les poules se font à la main : l'étape 1 suffit à elle seule pour tenir la soirée.
