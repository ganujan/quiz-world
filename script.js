
let pseudo = "";
let categorie = "";
let questionsPartie = [];
let numeroQuestion = 0;
let score = 0;
let points = 0;
let reponseVerrouillee = false;
let resultatEnregistre = false;
let sessionId = "";

// Gestion des questions admin
let questionEnModification = null;

const categoriesDisponibles = [
    "Culture générale",
    "Sciences",
    "Musique",
    "Jeux vidéo",
    "Sport",
    "Cinéma"
];

// =====================================
// COMMUNICATION AVEC SUPABASE
// =====================================

async function appelerQuiz(action, donnees = {}) {
    try {
        if (typeof supabaseClient === "undefined") {
            throw new Error("La connexion Supabase n'est pas initialisée. Vérifie supabase.js.");
        }

        const { data, error } = await supabaseClient.functions.invoke(
            "quiz-score",
            {
                body: {
                    action,
                    ...donnees
                }
            }
        );

        if (error) {
            console.error("Erreur Supabase :", error);

            let detail = error.message || "Erreur inconnue";

            if (error.context) {
                try {
                    const reponse = await error.context.json();
                    if (reponse.error) detail += " — " + reponse.error;
                    if (reponse.message) detail += " — " + reponse.message;
                } catch (_) {}
            }

            throw new Error(detail);
        }

        if (data?.error) {
            throw new Error(data.error);
        }

        return data;

    } catch (error) {
        console.error("Erreur complète :", error);
        throw error;
    }
}

// =====================================
// AFFICHAGE DES POINTS
// =====================================

function afficherPoints(variation = 0) {
    const affichage = document.getElementById("points-actuels");
    const animation = document.getElementById("animation-points");

    if (affichage) {
        affichage.textContent = "⭐ " + points + " points";
    }

    if (!animation) return;

    animation.classList.remove("points-gagnes", "points-perdus");
    animation.textContent = "";

    if (variation > 0) {
        animation.textContent = "+" + variation + " points";
        animation.classList.add("points-gagnes");
    } else if (variation < 0) {
        animation.textContent = variation + " points";
        animation.classList.add("points-perdus");
    } else if (variation === 0) {
        animation.textContent = "Aucun point perdu !";
    }

    void animation.offsetWidth;
}

// =====================================
// BARRE DE PROGRESSION
// =====================================

function mettreAJourProgression(pourcentage) {
    const remplissage = document.getElementById("progression-remplissage");
    const pourcentageTexte = document.getElementById("pourcentage-progression");
    const barre = document.getElementById("barre-progression");

    const valeur = Math.max(0, Math.min(100, pourcentage));

    if (remplissage) {
        remplissage.style.width = valeur + "%";
    }

    if (pourcentageTexte) {
        pourcentageTexte.textContent = valeur + " %";
    }

    if (barre) {
        barre.setAttribute("aria-valuenow", valeur);
    }
}

// =====================================
// CHANGER DE PAGE
// =====================================

function changerPage(nomPage) {
    const correspondance = {
        accueil: "accueil",
        categories: "categories-page",
        quiz: "quiz-page",
        resultats: "resultats-page",
        classement: "classement-page",
        "admin-login": "admin-login-page",
        admin: "admin-page"
    };

    Object.values(correspondance).forEach(id => {
        const page = document.getElementById(id);
        if (page) page.hidden = true;
    });

    const page = document.getElementById(correspondance[nomPage]);

    document.body.className = "page-" + nomPage;

    if (page) {
        page.hidden = false;
        page.style.animation = "none";
        void page.offsetWidth;
        page.style.animation = "";
    } else {
        console.error("Page introuvable :", correspondance[nomPage]);
    }
}

// =====================================
// COMMENCER
// =====================================

function commencer() {
    const champ = document.getElementById("pseudo");

    pseudo = champ.value.trim();

    if (!pseudo) {
        alert("Entre ton pseudo pour commencer !");
        return;
    }

    if (pseudo.length > 20) {
        alert("Ton pseudo ne doit pas dépasser 20 caractères.");
        return;
    }

    document.getElementById("bienvenue").textContent =
        "Bienvenue " + pseudo + " ! Choisis ta catégorie.";

    changerPage("categories");
}

// =====================================
// CHOISIR UNE CATÉGORIE
// =====================================

async function choisirCategorie(nomCategorie) {
    categorie = nomCategorie;

    score = 0;
    points = 0;
    numeroQuestion = 0;
    resultatEnregistre = false;
    sessionId = "";
    questionsPartie = [];

    changerPage("quiz");

    document.getElementById("categorie-titre").textContent =
        "🌟 " + categorie.toUpperCase();

    document.getElementById("numero-question").textContent =
        "Préparation de ta partie...";

    document.getElementById("texte-question").textContent =
        "Chargement des questions...";

    document.getElementById("reponses").innerHTML = "";
    document.getElementById("message-reponse").textContent = "";

    afficherPoints();
    mettreAJourProgression(0);

    const animation = document.getElementById("animation-points");
    if (animation) animation.textContent = "";

    try {
        const data = await appelerQuiz("start", {
            pseudo,
            categorie
        });

        if (!data.sessionId || !Array.isArray(data.questions)) {
            throw new Error("Le serveur n'a pas renvoyé les questions attendues.");
        }

        sessionId = data.sessionId;
        questionsPartie = data.questions;

        afficherQuestion();

    } catch (error) {
        alert("Impossible de lancer le quiz : " + error.message);
        changerPage("categories");
    }
}

// =====================================
// AFFICHER UNE QUESTION
// =====================================

function afficherQuestion() {
    reponseVerrouillee = false;

    const question = questionsPartie[numeroQuestion];

    if (!question) {
        afficherResultat();
        return;
    }

    document.getElementById("categorie-titre").textContent =
        "🌟 " + categorie.toUpperCase();

    document.getElementById("numero-question").textContent =
        "Question " + (numeroQuestion + 1) + " / " + questionsPartie.length;

    document.getElementById("texte-question").textContent =
        question.question;

    document.getElementById("message-reponse").textContent = "";

    const zone = document.getElementById("reponses");
    zone.innerHTML = "";

    question.reponses.forEach(reponse => {
        const bouton = document.createElement("button");

        bouton.textContent = reponse;
        bouton.onclick = () => verifierReponse(reponse, bouton);

        zone.appendChild(bouton);
    });

    afficherPoints();
    mettreAJourProgression(
        Math.round((numeroQuestion / questionsPartie.length) * 100)
    );
}

// =====================================
// VÉRIFIER UNE RÉPONSE
// =====================================

async function verifierReponse(reponse, boutonChoisi) {
    if (reponseVerrouillee) return;

    reponseVerrouillee = true;

    const boutons = document.querySelectorAll("#reponses button");

    boutons.forEach(b => b.disabled = true);

    document.getElementById("message-reponse").textContent =
        "Vérification de ta réponse...";

    try {
        const anciensPoints = points;

        const data = await appelerQuiz("answer", {
            sessionId,
            questionIndex: numeroQuestion,
            answer: reponse
        });

        score = data.score;

        if (data.points !== undefined) {
            points = Math.max(0, Number(data.points) || 0);
        } else if (data.pointsDelta !== undefined) {
            points = Math.max(0, points + Number(data.pointsDelta));
        }

        const variation = points - anciensPoints;

        afficherPoints(variation);

        // Mettre à jour la progression après la réponse
        const progression = Math.round(
            ((numeroQuestion + 1) / questionsPartie.length) * 100
        );

        mettreAJourProgression(progression);

        boutons.forEach(bouton => {
            if (bouton.textContent.trim() === data.bonneReponse?.trim()) {
                bouton.classList.add("bonne-reponse");
            }
        });

        if (data.correcte) {
            document.getElementById("message-reponse").textContent =
                "✅ Bravo ! Bonne réponse ! +100 points !";
        } else {
            boutonChoisi.classList.add("mauvaise-reponse");

            document.getElementById("message-reponse").textContent =
                "❌ Mauvaise réponse ! La bonne réponse est en vert.";
        }

        setTimeout(async () => {
            numeroQuestion++;

            if (numeroQuestion < questionsPartie.length) {
                afficherQuestion();
            } else {
                await afficherResultat();
            }
        }, 1800);

    } catch (error) {
        reponseVerrouillee = false;

        boutons.forEach(b => b.disabled = false);

        document.getElementById("message-reponse").textContent =
            "⚠️ " + error.message;
    }
}

// =====================================
// ENREGISTRER LE RÉSULTAT
// =====================================

async function enregistrerResultat() {
    if (resultatEnregistre) return true;

    const data = await appelerQuiz("finish", {
        sessionId
    });

    score = data.score;

    if (data.points !== undefined) {
        points = Math.max(0, Number(data.points) || 0);
    }

    resultatEnregistre = true;

    return true;
}

// =====================================
// AFFICHER LE RÉSULTAT
// =====================================

async function afficherResultat() {
    mettreAJourProgression(100);

    document.getElementById("texte-question").textContent =
        "Enregistrement de ton résultat...";

    try {
        await enregistrerResultat();
    } catch (error) {
        alert("Ton score n'a pas pu être enregistré : " + error.message);
        return;
    }

    const note = score * 2;

    const celebration = document.getElementById("celebration");
    const titre = document.getElementById("titre-resultat");

    celebration.innerHTML = "";
    titre.classList.remove("victoire");

    if (note >= 10) {
        titre.textContent = "🏆 BRAVO, TU AS GAGNÉ ! 🎉";

        document.getElementById("appreciation").textContent =
            "Félicitations " + pseudo + " ! Continue comme ça ! 🌟";

        titre.classList.add("victoire");

        for (let i = 0; i < 7; i++) {
            const feu = document.createElement("div");

            feu.className = "feu-artifice";
            feu.style.left = (10 + Math.random() * 80) + "%";
            feu.style.top = (15 + Math.random() * 65) + "%";
            feu.style.animationDelay = (Math.random() * 1.5) + "s";

            celebration.appendChild(feu);
        }

    } else {
        titre.textContent = "💪 TU PEUX Y ARRIVER !";

        document.getElementById("appreciation").textContent =
            "Continue ainsi, tu peux y arriver ! Ne baisse pas les bras ! 📚";
    }

    document.getElementById("resultat").textContent =
        pseudo + ", tu as obtenu " + score + " / 10 et " + points + " points.";

    document.getElementById("note-finale").textContent =
        "Ta note : " + note + " / 20";

    changerPage("resultats");
}

// =====================================
// CLASSEMENT
// =====================================

async function afficherClassement() {
    changerPage("classement");

    const liste = document.getElementById("liste-classement");

    liste.innerHTML = "⏳ Chargement du classement...";

    try {
        const data = await appelerQuiz("leaderboard");
        const classement = data.classement || [];

        liste.innerHTML = "";

        if (classement.length === 0) {
            liste.textContent = "Aucun joueur pour le moment !";
            return;
        }

        classement.forEach((joueur, index) => {
            const ligne = document.createElement("div");

            ligne.className = "ligne-classement";
            ligne.textContent =
                (index + 1) + "e - " +
                joueur.pseudo + " | " +
                joueur.categorie + " | " +
                joueur.score + "/10 (" +
                joueur.note + "/20) | ⭐ " +
                (joueur.points ?? 0) + " points";

            liste.appendChild(ligne);
        });

    } catch (error) {
        liste.textContent = "Impossible de charger le classement : " + error.message;
    }
}

// =====================================
// RETOURS ET RECOMMENCER
// =====================================

function recommencer() {
    choisirCategorie(categorie);
}

function retourCategories() {
    document.getElementById("bienvenue").textContent =
        "Bienvenue " + pseudo + " ! Choisis ta catégorie.";

    changerPage("categories");
}

function retourAccueil() {
    changerPage("accueil");
}

// =====================================
// ESPACE ADMINISTRATEUR
// =====================================

function afficherConnexionAdmin() {
    const message = document.getElementById("admin-message");

    if (message) message.textContent = "";

    const email = document.getElementById("admin-email");
    const password = document.getElementById("admin-password");

    if (email) email.value = "";
    if (password) password.value = "";

    changerPage("admin-login");
}

async function connecterAdmin() {
    const email = document.getElementById("admin-email")?.value.trim();
    const password = document.getElementById("admin-password")?.value;
    const message = document.getElementById("admin-message");

    if (!email || !password) {
        if (message) message.textContent = "Entre ton adresse e-mail et ton mot de passe.";
        return;
    }

    if (message) message.textContent = "⏳ Connexion en cours...";

    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        if (!data.session) {
            throw new Error("Aucune session n'a été créée.");
        }

        if (message) message.textContent = "✅ Connexion réussie !";

        await afficherAdmin();

    } catch (error) {
        console.error(error);

        if (message) {
            message.textContent = "❌ " + error.message;
        }
    }
}

// =====================================
// TABLEAU DE BORD ADMIN
// =====================================

async function afficherAdmin() {
    changerPage("admin");

    const contenu = document.getElementById("admin-contenu");

    if (!contenu) {
        console.error("Élément admin-contenu introuvable.");
        return;
    }

    contenu.textContent = "⏳ Chargement de l'espace administrateur...";

    try {
        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
            changerPage("admin-login");
            return;
        }

        contenu.innerHTML = "";

        // Résultats des joueurs
        const titreResultats = document.createElement("h2");
        titreResultats.textContent = "📊 Résultats des joueurs";
        contenu.appendChild(titreResultats);

        const { data: scoresData, error: scoresError } = await supabaseClient
            .from("scores")
            .select("*")
            .order("created_at", { ascending: false });

        if (scoresError) throw scoresError;

        if (!scoresData || scoresData.length === 0) {
            const vide = document.createElement("p");
            vide.textContent = "Aucun résultat pour le moment.";
            contenu.appendChild(vide);
        } else {
            scoresData.forEach(joueur => {
                const ligne = document.createElement("div");
                ligne.className = "ligne-classement";

                const informations = document.createElement("p");
                informations.textContent =
                    joueur.pseudo + " | " +
                    joueur.categorie + " | " +
                    joueur.score + "/10 (" +
                    joueur.note + "/20) | ⭐ " +
                    (joueur.points ?? 0) + " points";

                const bouton = document.createElement("button");
                bouton.textContent = "🗑️ Supprimer";
                bouton.onclick = () => supprimerResultat(joueur.id);

                ligne.appendChild(informations);
                ligne.appendChild(bouton);

                contenu.appendChild(ligne);
            });
        }

        // Gestion des questions
        const separateur = document.createElement("hr");
        contenu.appendChild(separateur);

        await afficherGestionQuestions(contenu);

    } catch (error) {
        console.error(error);
        contenu.textContent =
            "❌ Impossible de charger l'espace administrateur : " + error.message;
    }
}

// =====================================
// GESTION DES QUESTIONS
// =====================================

async function afficherGestionQuestions(contenu) {
    const titre = document.createElement("h2");
    titre.textContent = "📝 Gestion des questions";
    contenu.appendChild(titre);

    const description = document.createElement("p");
    description.textContent =
        "Ajoute, modifie ou supprime les questions de ton quiz.";
    contenu.appendChild(description);

    const formulaire = document.createElement("div");
    formulaire.id = "formulaire-question";

    const titreFormulaire = document.createElement("h3");
    titreFormulaire.id = "titre-formulaire-question";
    titreFormulaire.textContent = "➕ Ajouter une question";
    formulaire.appendChild(titreFormulaire);

    const selectCategorie = document.createElement("select");
    selectCategorie.id = "question-categorie";

    categoriesDisponibles.forEach(categorieNom => {
        const option = document.createElement("option");
        option.value = categorieNom;
        option.textContent = categorieNom;
        selectCategorie.appendChild(option);
    });

    formulaire.appendChild(creerLabel("Catégorie"));
    formulaire.appendChild(selectCategorie);

    const champQuestion = document.createElement("textarea");
    champQuestion.id = "question-texte";
    champQuestion.placeholder = "Écris ta question ici...";
    champQuestion.rows = 3;

    formulaire.appendChild(creerLabel("Question"));
    formulaire.appendChild(champQuestion);

    for (let i = 1; i <= 4; i++) {
        const champ = document.createElement("input");
        champ.type = "text";
        champ.id = "question-reponse-" + i;
        champ.placeholder = "Réponse " + i;

        formulaire.appendChild(creerLabel("Réponse " + i));
        formulaire.appendChild(champ);
    }

    const selectCorrecte = document.createElement("select");
    selectCorrecte.id = "question-correcte";

    for (let i = 1; i <= 4; i++) {
        const option = document.createElement("option");
        option.value = String(i);
        option.textContent = "Réponse " + i;
        selectCorrecte.appendChild(option);
    }

    formulaire.appendChild(creerLabel("Quelle est la bonne réponse ?"));
    formulaire.appendChild(selectCorrecte);

    const boutonEnregistrer = document.createElement("button");
    boutonEnregistrer.id = "bouton-enregistrer-question";
    boutonEnregistrer.textContent = "💾 Enregistrer la question";
    boutonEnregistrer.onclick = enregistrerQuestion;

    formulaire.appendChild(boutonEnregistrer);

    const boutonAnnuler = document.createElement("button");
    boutonAnnuler.textContent = "Annuler";
    boutonAnnuler.className = "secondaire";
    boutonAnnuler.onclick = annulerModificationQuestion;

    formulaire.appendChild(boutonAnnuler);

    const message = document.createElement("p");
    message.id = "message-question-admin";
    formulaire.appendChild(message);

    contenu.appendChild(formulaire);

    const titreListe = document.createElement("h3");
    titreListe.textContent = "📚 Questions enregistrées";
    contenu.appendChild(titreListe);

    const liste = document.createElement("div");
    liste.id = "liste-questions-admin";
    liste.textContent = "⏳ Chargement des questions...";
    contenu.appendChild(liste);

    await chargerQuestionsAdmin();
}

// =====================================
// CRÉER UN LABEL
// =====================================

function creerLabel(texte) {
    const label = document.createElement("label");
    label.textContent = texte;
    return label;
}

// =====================================
// CHARGER LES QUESTIONS
// =====================================

async function chargerQuestionsAdmin() {
    const liste = document.getElementById("liste-questions-admin");

    if (!liste) return;

    liste.textContent = "⏳ Chargement des questions...";

    try {
        const { data, error } = await supabaseClient
            .from("quiz_questions")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        liste.innerHTML = "";

        if (!data || data.length === 0) {
            liste.textContent =
                "Aucune question enregistrée. Tu peux en ajouter avec le formulaire ci-dessus.";
            return;
        }

        data.forEach(question => {
            const carte = document.createElement("div");
            carte.className = "ligne-classement";

            const informations = document.createElement("div");

            const nomCategorie = document.createElement("strong");
            nomCategorie.textContent = "📁 " + question.categorie;

            const texte = document.createElement("p");
            texte.textContent = question.question;

            const reponses = document.createElement("p");
            reponses.textContent =
                "Réponses : " + question.reponses.join(" | ");

            const correcte = document.createElement("p");
            correcte.textContent =
                "✅ Bonne réponse : " + question.correcte;

            informations.appendChild(nomCategorie);
            informations.appendChild(texte);
            informations.appendChild(reponses);
            informations.appendChild(correcte);

            const boutonModifier = document.createElement("button");
            boutonModifier.textContent = "✏️ Modifier";
            boutonModifier.onclick = () => preparerModificationQuestion(question);

            const boutonSupprimer = document.createElement("button");
            boutonSupprimer.textContent = "🗑️ Supprimer";
            boutonSupprimer.onclick = () => supprimerQuestion(question.id);

            carte.appendChild(informations);
            carte.appendChild(boutonModifier);
            carte.appendChild(boutonSupprimer);

            liste.appendChild(carte);
        });

    } catch (error) {
        console.error(error);
        liste.textContent =
            "❌ Impossible de charger les questions : " + error.message;
    }
}

// =====================================
// ENREGISTRER OU MODIFIER UNE QUESTION
// =====================================

async function enregistrerQuestion() {
    const categorieQuestion =
        document.getElementById("question-categorie").value;

    const texteQuestion =
        document.getElementById("question-texte").value.trim();

    const reponses = [];

    for (let i = 1; i <= 4; i++) {
        reponses.push(
            document.getElementById("question-reponse-" + i).value.trim()
        );
    }

    const numeroCorrecte =
        Number(document.getElementById("question-correcte").value);

    const message = document.getElementById("message-question-admin");

    if (!texteQuestion) {
        message.textContent = "⚠️ Écris une question.";
        return;
    }

    if (reponses.some(reponse => !reponse)) {
        message.textContent = "⚠️ Remplis les 4 réponses.";
        return;
    }

    if (new Set(reponses).size !== 4) {
        message.textContent = "⚠️ Les 4 réponses doivent être différentes.";
        return;
    }

    const donnees = {
        categorie: categorieQuestion,
        question: texteQuestion,
        reponses: reponses,
        correcte: reponses[numeroCorrecte - 1]
    };

    message.textContent = "⏳ Enregistrement...";

    try {
        let resultat;

        if (questionEnModification) {
            resultat = await supabaseClient
                .from("quiz_questions")
                .update(donnees)
                .eq("id", questionEnModification);
        } else {
            resultat = await supabaseClient
                .from("quiz_questions")
                .insert([donnees]);
        }

        if (resultat.error) throw resultat.error;

        message.textContent = "✅ Question enregistrée !";

        annulerModificationQuestion();
        await chargerQuestionsAdmin();

    } catch (error) {
        console.error(error);
        message.textContent =
            "❌ Erreur : " + error.message;
    }
}

// =====================================
// PRÉPARER LA MODIFICATION
// =====================================

function preparerModificationQuestion(question) {
    questionEnModification = question.id;

    document.getElementById("titre-formulaire-question").textContent =
        "✏️ Modifier une question";

    document.getElementById("question-categorie").value =
        question.categorie;

    document.getElementById("question-texte").value =
        question.question;

    for (let i = 1; i <= 4; i++) {
        document.getElementById("question-reponse-" + i).value =
            question.reponses[i - 1] || "";
    }

    const indexCorrecte = question.reponses.indexOf(question.correcte);

    document.getElementById("question-correcte").value =
        String(indexCorrecte >= 0 ? indexCorrecte + 1 : 1);

    document.getElementById("bouton-enregistrer-question").textContent =
        "💾 Enregistrer les modifications";

    document.getElementById("message-question-admin").textContent =
        "Tu modifies une question existante.";

    document.getElementById("formulaire-question").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// =====================================
// ANNULER LA MODIFICATION
// =====================================

function annulerModificationQuestion() {
    questionEnModification = null;

    const formulaire = document.getElementById("formulaire-question");

    if (!formulaire) return;

    document.getElementById("titre-formulaire-question").textContent =
        "➕ Ajouter une question";

    document.getElementById("question-texte").value = "";

    for (let i = 1; i <= 4; i++) {
        document.getElementById("question-reponse-" + i).value = "";
    }

    document.getElementById("question-categorie").selectedIndex = 0;
    document.getElementById("question-correcte").selectedIndex = 0;

    document.getElementById("bouton-enregistrer-question").textContent =
        "💾 Enregistrer la question";

    document.getElementById("message-question-admin").textContent = "";
}

// =====================================
// SUPPRIMER UNE QUESTION
// =====================================

async function supprimerQuestion(id) {
    if (!confirm("Veux-tu vraiment supprimer cette question ?")) return;

    try {
        const { error } = await supabaseClient
            .from("quiz_questions")
            .delete()
            .eq("id", id);

        if (error) throw error;

        await chargerQuestionsAdmin();

    } catch (error) {
        console.error(error);
        alert("Impossible de supprimer la question : " + error.message);
    }
}

// =====================================
// SUPPRIMER UN RÉSULTAT
// =====================================

async function supprimerResultat(id) {
    if (!confirm("Veux-tu vraiment supprimer ce résultat ?")) return;

    try {
        const { error } = await supabaseClient
            .from("scores")
            .delete()
            .eq("id", id);

        if (error) throw error;

        await afficherAdmin();

    } catch (error) {
        console.error(error);
        alert("Impossible de supprimer : " + error.message);
    }
}

// =====================================
// DÉCONNEXION ADMIN
// =====================================

async function deconnecterAdmin() {
    try {
        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        changerPage("accueil");

    } catch (error) {
        alert("Erreur de déconnexion : " + error.message);
    }
}
