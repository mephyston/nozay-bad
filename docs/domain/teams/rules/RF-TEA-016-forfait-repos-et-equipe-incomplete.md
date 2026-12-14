# RF-TEA-016 : Forfait, repos et équipe incomplète entre équipes du club

## 1. Description et Objectif Métier

Dans les départementaux mixte et masculin, ce qu'une équipe du club fait d'une journée en engage d'autres. Un forfait, une exemption ou une équipe incomplète peuvent faire perdre par pénalité des rencontres que leur propre composition ne permettait pas de deviner. Aucun capitaine ne voit les autres équipes : l'outil le signale à chacun.

---

## 2. Domaine Fonctionnel

- **Domaine** : teams
- **Agrégat / Entité clé** : `team_fixtures.status` (`scheduled`, `bye`, `forfeit`), `lineup_slots`, `club_teams.number`
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

Seuls les règlements mixte et masculin contiennent ces règles. Les vétérans n'en ont aucune, et le régional est hors du champ. Toutes trois sont des avertissements affichés en rouge, comme les autres fautes de composition.

### Équipe incomplète au-dessus d'une équipe complète (`W10`, art. 7.4.3)

> Une équipe doit se présenter au complet si une des équipes inférieures du club se présente complète. En cas d'infraction, toutes les équipes inférieures à l'équipe incomplète auront rencontre perdue par pénalité. Une dérogation à cette règle sera acceptée une seule fois pendant la saison, par équipe incomplète.

- Incomplète : au moins une ligne saisie, moins que le format. Une équipe qui n'a rien saisi n'est pas jugée.
- L'avertissement apparaît chez l'équipe incomplète et chez chaque équipe du dessous.
- **Masculin** : sous la D1-D3, seules les équipes de D2 et D3 comptent. La D4 « Promotion » ne regarde qu'elle-même.

### Équipe forfait (`W11`, art. 7.3.3)

> Aucun des joueurs de cette équipe (la composition de l'équipe à la journée précédente étant la référence) n'est autorisé à disputer une rencontre sur cette même journée pour une autre équipe du club, quel que soit le championnat. […] Toutes les équipes inférieures dans ce même championnat auront rencontre perdue par pénalité.

- « Quel que soit le championnat » : le forfait d'une équipe de mixte, de masculin ou de régional ferme ses joueurs à toutes les autres. Une équipe régionale dispute deux rencontres : elle n'est lue comme forfait que si les deux le sont. Les vétérans, hors du groupe de la semaine, ne sont pas lus.
- **Masculin** : un forfait en D1-D3 entraîne les équipes inférieures hors D4, un forfait en D4 la D4 seulement.

### Équipe au repos (`W12`, art. 6.3.10)

> Aucune descente d'un membre d'une équipe au repos dans une des équipes inférieures du club n'est autorisée et la montée d'un seul membre de l'équipe au repos dans une équipe supérieure sera autorisée. La composition de référence pour l'équipe au repos est celle de la journée précédente.

- Le seul membre admis à monter se compte sur toutes les équipes du dessus réunies.
- L'exemption doit être enregistrée (`status = 'bye'`) : sans rencontre saisie, l'outil ne sait pas que l'équipe est au repos.

### Référence : la journée précédente

La composition de référence d'une équipe est celle de sa dernière rencontre saisie avant la semaine de la journée.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Forfait, repos et équipe incomplète

  Scénario: L'équipe du dessus est incomplète, celle du dessous complète
    Étant donné NBA-6 composée sur 5 lignes sur 6 en masculin D2
    Et NBA-7 composée sur 6 lignes en D2
    Quand le capitaine de NBA-6 ou de NBA-7 consulte sa composition
    Alors un avertissement rappelle que NBA-7 perdrait sa rencontre

  Scénario: La D4 ne compte pas pour les divisions supérieures
    Étant donné NBA-6 incomplète en D3
    Et NBA-7 complète en D4
    Quand le capitaine de NBA-6 consulte sa composition
    Alors aucun avertissement d'équipe incomplète ne s'affiche

  Scénario: Les joueurs d'une équipe forfait
    Étant donné NBA-3 du mixte déclarée forfait cette semaine
    Et un joueur de sa composition de la journée précédente
    Quand le capitaine de NBA-7 du masculin l'aligne
    Alors un avertissement indique que la rencontre serait perdue

  Scénario: Le forfait du dessus entraîne le dessous
    Étant donné NBA-6 déclarée forfait sur la journée
    Quand le capitaine de NBA-7 compose
    Alors un avertissement indique que NBA-7 perd sa rencontre par pénalité

  Scénario: Un membre de l'équipe au repos ne descend pas
    Étant donné NBA-6 au repos, et un joueur de sa composition de la journée précédente
    Quand le capitaine de NBA-7 l'aligne
    Alors un avertissement l'interdit

  Scénario: Un seul membre de l'équipe au repos monte
    Étant donné NBA-6 au repos
    Et deux joueurs de sa composition précédente alignés en NBA-4 et NBA-5
    Quand l'un des deux capitaines consulte sa composition
    Alors un avertissement indique qu'un seul est admis
```
