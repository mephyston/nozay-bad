# RF-CMS-003 : Actualité à la une de l'espace adhérent

## 1. Description et Objectif Métier

L'accueil de l'espace adhérent ouvrait sur les inscriptions (interclubs, séances, prochain rendez-vous) et reléguait les actualités en bas de page. Une actualité « à la une » passe désormais en tête, juste sous le bonjour : l'accueil raconte d'abord ce qui se passe au club. Le bureau peut choisir laquelle.

---

## 2. Domaine Fonctionnel

- **Domaine** : cms (lecture composée par l'espace adhérent avec l'agenda)
- **Agrégat / Entité clé** : Actualité (`cms_posts.pinned_at`)
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**L'actualité à la une est l'épinglée, sinon la plus récente.** Parmi les actualités publiées que l'adhérent peut lire (RF-CMS-001), celle que le bureau a épinglée ; à défaut, la plus récente.

**Seule une actualité publiée s'épingle.** Épingler un brouillon est refusé : il n'apparaîtrait pas, et retirerait l'épingle de celle qui est à la une.

**Une seule actualité épinglée à la fois.** En épingler une retire l'épingle de la précédente, dans la même écriture.

**L'épingle expire seule au bout de 30 jours.** Une épingle oubliée ne fige pas l'accueil : passé ce délai, la plus récente reprend la une. L'éditeur affiche « En tête de l'accueil jusqu'au JJ/MM ». Réépingler une actualité dont l'épingle a expiré repart pour 30 jours ; modifier une actualité épinglée ne prolonge pas son épingle.

**L'actualité à la une sort de la liste.** « Dernières actualités » montre les deux suivantes, jamais celle déjà en tête.

**Le rendez-vous annoncé porte son inscription à la une.** Si l'actualité est rattachée à un rendez-vous à venir de l'agenda, la carte « À la une » montre ce rendez-vous avec son bouton d'inscription (ou « Inscrit »), et la carte « Prochain rendez-vous » passe au suivant pour ne pas le montrer deux fois. Un rendez-vous complet ou aux inscriptions closes garde sa ligne, sans bouton actif. Un rendez-vous annulé, passé ou au-delà des cinq prochains n'apparaît pas : l'actualité reste à la une, sans inscription.

**Hors périmètre** : le site public n'a pas de une.

---

## 4. Critères d'Acceptation

```gherkin
Fonctionnalité: Actualité à la une

  Scénario: Épingler remplace l'épingle précédente
    Étant donné l'actualité « Soirée raclette » épinglée
    Quand le bureau épingle « Soirée blackminton »
    Alors seule « Soirée blackminton » est à la une

  Scénario: L'épingle expire
    Étant donné une actualité épinglée il y a 31 jours
    Alors l'actualité la plus récente est à la une

  Scénario: Le rendez-vous annoncé n'apparaît qu'une fois
    Étant donné l'actualité à la une rattachée à la soirée blackminton à venir
    Alors la carte « À la une » porte le bouton « S'inscrire à la soirée »
    Et la carte « Prochain rendez-vous » montre le rendez-vous suivant
```

Tests : `libs/domains/cms/posts/update-post/pinning.test.ts`.
