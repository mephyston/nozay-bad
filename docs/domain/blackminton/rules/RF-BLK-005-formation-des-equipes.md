# RF-BLK-005 : Formation des équipes par l'organisateur

## 1. Description et Objectif Métier

À la limite sur place (19h45), l'organisateur place les joueurs en recherche d'équipe et règle le sort des équipes trop petites. La soirée est festive : des équipes mélangées et de force comparable valent mieux que des équipes par niveau.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Équipe
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Qui compte.** Seuls les joueurs présents, c'est-à-dire payés ou offerts (RF-BLK-004), inscrits au tournoi, entrent dans la formation. Un absent reste inscrit mais n'est placé nulle part.

**Un groupe joue ensemble.** Les joueurs inscrits ensemble (le groupe, RF-BLK-002) veulent jouer dans la même équipe. L'outil ne les sépare jamais ; seul l'organisateur peut le faire, à la main. Un groupe de plus de 6 joueurs est coupé en parts de 6. Un groupe qui veut jouer seul et compte au moins 3 présents forme sa propre équipe, non complétable ; en deçà, il est complété comme les autres.

**Valeur d'un niveau.** Débutant = 1, intermédiaire = 2, confirmé = 3. La force d'une équipe est la moyenne des valeurs de ses joueurs présents.

**Proposition de l'outil**, dans cet ordre :
1. **Compléter.** Les équipes complétables de moins de 3 joueurs présents reçoivent des joueurs en recherche d'équipe, en commençant par l'équipe la plus faible, jusqu'à 3 joueurs. Celles de 3 à 5 joueurs ne sont complétées que s'il reste des joueurs une fois l'étape 2 faite.
2. **Former.** Les joueurs restants forment des équipes de 4. Les groupes sont placés d'abord, chacun dans l'équipe qui a le plus de place ; une équipe peut monter à 5, puis 6, plutôt que de couper un groupe. S'il en reste 3, ils forment une équipe de 3. S'il en reste 1 ou 2, ils complètent des équipes formées jusqu'à 5. Les forces des équipes formées sont aussi proches que possible, avec un confirmé au plus par équipe tant que c'est possible.
3. **Viser un nombre pair d'équipes.** Le tournoi fait jouer toutes les équipes à chaque tour (RF-BLK-006) : avec un nombre impair, l'une d'elles est au repos. L'outil choisit le nombre d'équipes à former pour que le total des équipes engagées soit pair : d'abord avec des équipes de 3 à 5, à défaut de 3 à 6. Si aucun choix ne le permet, le total reste impair.
4. **Signaler** les équipes non complétables de moins de 3 joueurs présents : l'organisateur les complète à la main, les fusionne avec une autre ou les retire du tournoi.

Les équipes formées reçoivent un nom tiré au sort, comme toute équipe (RF-BLK-003). Chaque équipe touchée qui n'a pas de capitaine en reçoit un, désigné d'office (RF-BLK-003).

**L'organisateur décide.** « Proposer la formation » pose la proposition en aperçu sur le tableau de l'onglet Équipes : les joueurs proposés ressortent dans leur équipe, les équipes nouvelles s'ajoutent au tableau, et rien n'est écrit. L'organisateur glisse les joueurs proposés d'une équipe à l'autre, demande une autre proposition (l'ordre change entre joueurs de même niveau), annule, ou valide : la formation n'est écrite qu'à « Valider la formation ». Le bouton reste visible quand aucun présent n'attend d'équipe, inactif, avec la raison. Une fois le tournoi lancé, la proposition n'est plus offerte. Après application, il peut encore déplacer des joueurs tant que le tournoi n'a pas commencé (RF-BLK-006).

**Glisser-déposer.** Dans l'onglet Équipes de l'admin, sur ordinateur, l'organisateur glisse un groupe par son en-tête (tout le groupe passe, ou personne) ou un joueur par son nom (lui seul) vers une autre équipe, vers « Sans équipe », ou vers « Nouvelle équipe », qui crée une équipe complétable au nom tiré au sort. Une équipe qui dépasserait 6 joueurs refuse le dépôt. Une fois le tournoi lancé, plus rien ne se glisse. Une fois le tournoi lancé, seul un joueur sans équipe se glisse encore, vers une équipe existante qui a de la place : plus de nouvelle équipe, et personne ne sort d'une équipe.

**Au téléphone.** Glisser ne fait pas défiler la page : un appui long sur un joueur, ou sur l'en-tête de son groupe, ouvre un tiroir qui liste les destinations permises (équipes avec de la place, nouvelle équipe, sans équipe), selon les mêmes règles.

**Placer à la main.** Depuis l'admin (organisateurs), à toute heure jusqu'à la clôture de la soirée, un joueur inscrit au tournoi peut être placé dans n'importe quelle équipe de moins de 6 joueurs, complétable ou non, changé d'équipe, ou remis en recherche d'équipe. Le placement se fait joueur par joueur : les mineurs d'un inscripteur ne le suivent pas. Le joueur sorti perd le capitanat s'il l'avait ; une équipe restée sans adulte est dissoute et ses joueurs repassent en recherche d'équipe (RF-BLK-003).

**Arrivées tardives.** Un joueur arrivé après la formation est placé ainsi dans une équipe de moins de 6 joueurs. Passé la limite d'inscription sur place, la caisse peut aussi placer un tel retardataire, sans équipe, dans une équipe qui a de la place : c'est son seul geste sur les équipes. Avant cette heure, elle montre l'équipe de chacun, sans rien y changer.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Formation des équipes

  Scénario: Compléter une équipe trop petite
    Étant donné « Les Fluos », complétable, avec 2 joueurs présents
    Et 9 joueurs présents en recherche d'équipe
    Quand l'organisateur lance la proposition
    Alors « Les Fluos » reçoivent 1 joueur
    Et les 8 autres forment 2 équipes de 4

  Scénario: Équilibrer les équipes formées
    Étant donné 8 joueurs en recherche d'équipe : 2 confirmés, 2 intermédiaires et 4 débutants
    Quand l'organisateur lance la proposition
    Alors 2 équipes de 4 sont proposées, chacune avec 1 confirmé, 1 intermédiaire et 2 débutants

  Scénario: Les absents ne sont pas placés
    Étant donné un joueur en recherche d'équipe qui n'a pas payé
    Quand l'organisateur lance la proposition
    Alors ce joueur n'est placé dans aucune équipe

  Scénario: Une équipe non complétable trop petite est signalée
    Étant donné « Les Ombres », non complétable, avec 2 joueurs présents
    Quand l'organisateur lance la proposition
    Alors « Les Ombres » sont signalées comme incomplètes
    Et aucun joueur ne leur est ajouté d'office

  Scénario: La proposition n'est rien tant qu'elle n'est pas appliquée
    Quand l'organisateur lance la proposition puis quitte l'écran sans l'appliquer
    Alors aucune équipe n'est modifiée

  Scénario: Placer un joueur depuis la caisse
    Étant donné Léa, en recherche d'équipe, et « Les Comètes » avec 5 joueurs
    Quand l'accueil place Léa dans « Les Comètes » depuis la caisse
    Alors Léa est dans « Les Comètes », qui compte 6 joueurs

  Scénario: Une équipe pleine refuse
    Étant donné « Bad Guys » avec 6 joueurs
    Quand l'organisateur y place Hugo
    Alors le placement est refusé : 6 joueurs au plus

  Scénario: Le dernier adulte change d'équipe
    Étant donné « Les Éclairs » avec Alice, capitaine, et Jade, sa fille mineure
    Quand l'organisateur place Alice dans « Les Comètes »
    Alors « Les Éclairs » est dissoute
    Et Jade passe en recherche d'équipe

  Scénario: Viser un nombre pair d'équipes
    Étant donné 5 équipes engagées et 9 joueurs présents en recherche d'équipe
    Quand l'organisateur lance la proposition
    Alors l'outil forme 3 équipes de 3, pour 8 équipes en tout
    Et non 2 équipes de 5 et 4, qui en feraient 7

  Scénario: Un groupe inscrit ensemble reste ensemble
    Étant donné Léa, qui a inscrit Tom et Zoé, tous trois présents et sans équipe
    Quand l'organisateur lance la proposition
    Alors Léa, Tom et Zoé sont dans la même équipe

  Scénario: Un groupe qui veut jouer seul forme son équipe
    Étant donné Léa, Tom et Zoé, présents, inscrits ensemble avec le vœu « rien que nous »
    Quand l'organisateur applique la proposition
    Alors ils forment une équipe à eux trois, non complétable

  Scénario: Glisser tout un groupe
    Étant donné Léa et Tom, inscrits ensemble, dans « Les Comètes », dont Léa est capitaine
    Quand l'organisateur glisse leur groupe vers « Les Zèbres », qui compte 1 joueur
    Alors Léa et Tom sont dans « Les Zèbres »
    Et « Les Comètes » n'a plus de capitaine

  Scénario: Un groupe trop nombreux pour l'équipe visée
    Étant donné un groupe de 3 joueurs et « Les Zèbres », qui en compte 4
    Quand l'organisateur glisse le groupe vers « Les Zèbres »
    Alors le dépôt est refusé et personne ne bouge

  Scénario: Former une équipe en glissant
    Étant donné Jade, seule dans « Les Comètes »
    Quand l'organisateur la glisse vers « Nouvelle équipe »
    Alors Jade est dans une équipe nouvelle au nom tiré au sort
    Et « Les Comètes », restée sans adulte, est dissoute
```
