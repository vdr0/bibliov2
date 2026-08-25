/* ===========================================================
   MA BIBLIOTHÈQUE — logique de l'application
   Toutes les données sont enregistrées dans le localStorage du
   navigateur : rien n'est envoyé sur un serveur, tout reste chez vous.
   =========================================================== */

const STORAGE_KEY = 'ma-bibliotheque-livres';
const TEINTES_PLACEHOLDER = ['#c1954a', '#6f9877', '#a8402c', '#5c7a94', '#8a6bab', '#a67b39'];

// --- État de l'application ---
let livres = [];
let filtreActuel = 'tous';
let rechercheActuelle = '';
let livreEnEdition = null;       // id du livre en cours de modification (ou null pour un ajout)
let livreAPreter = null;         // id du livre concerné par la modale de prêt
let couvertureTemporaire = null; // couverture choisie dans le formulaire, avant validation

// ==================== INITIALISATION ====================

document.addEventListener('DOMContentLoaded', () => {
  chargerLivres();
  genererEtagere();
  initEcouteurs();
  rendreLivres();
});

function genererEtagere() {
  const etagere = document.getElementById('etagere');
  if (!etagere) return;
  etagere.innerHTML = Array.from({ length: 44 }, () => '<div class="dos"></div>').join('');
}

// ==================== STOCKAGE (localStorage) ====================

function chargerLivres() {
  const donnees = localStorage.getItem(STORAGE_KEY);
  if (donnees === null) {
    // Première visite : quelques livres d'exemple pour découvrir l'appli
    livres = livresExemple();
    sauvegarderLivres();
  } else {
    try {
      livres = JSON.parse(donnees);
    } catch (erreur) {
      console.error('Impossible de lire la bibliothèque enregistrée :', erreur);
      livres = [];
    }
  }
}

function sauvegarderLivres() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(livres));
  } catch (erreur) {
    console.error("Impossible d'enregistrer la bibliothèque :", erreur);
    afficherToast('Erreur : impossible d\'enregistrer (stockage plein ?)');
  }
}

function livresExemple() {
  const ilYA5Jours = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return [
    {
      id: genererId(), titre: 'Le Petit Prince', auteur: 'Antoine de Saint-Exupéry',
      genre: 'Conte', resume: "Un aviateur en panne dans le désert rencontre un petit garçon venu d'une autre planète, qui lui raconte ses voyages et sa quête d'amitié.",
      couverture: '', prete: false, emprunteur: '', datePret: '', dateAjout: new Date().toISOString()
    },
    {
      id: genererId(), titre: '1984', auteur: 'George Orwell',
      genre: 'Science-fiction', resume: "Dans un régime totalitaire sous surveillance constante, Winston Smith commence à douter du système qui contrôle jusqu'à la vérité et la pensée elle-même.",
      couverture: '', prete: true, emprunteur: 'Camille', datePret: ilYA5Jours, dateAjout: new Date().toISOString()
    },
    {
      id: genererId(), titre: 'Les Misérables', auteur: 'Victor Hugo',
      genre: 'Roman', resume: "L'histoire de Jean Valjean, ancien bagnard en quête de rédemption, sur fond de misère sociale et de révolution dans la France du XIXe siècle.",
      couverture: '', prete: false, emprunteur: '', datePret: '', dateAjout: new Date().toISOString()
    }
  ];
}

// ==================== AFFICHAGE ====================

function rendreLivres() {
  const grille = document.getElementById('grille-livres');
  const etatVide = document.getElementById('etat-vide');

  const livresAffiches = livres
    .map((livre, index) => ({ livre, numero: index + 1 }))
    .filter(({ livre }) => correspondAuFiltre(livre) && correspondALaRecherche(livre));

  if (livresAffiches.length === 0) {
    grille.innerHTML = '';
    etatVide.hidden = false;
    etatVide.querySelector('.etat-vide-titre').textContent =
      livres.length === 0 ? 'Le rayon est vide' : 'Aucun résultat';
    etatVide.querySelector('.etat-vide-texte').textContent =
      livres.length === 0
        ? 'Ajoutez votre premier livre pour commencer votre catalogue.'
        : 'Aucun livre ne correspond à votre recherche ou au filtre choisi.';
  } else {
    etatVide.hidden = true;
    grille.innerHTML = livresAffiches.map(({ livre, numero }) => creerCarteLivre(livre, numero)).join('');
  }

  mettreAJourStats();
}

function correspondAuFiltre(livre) {
  if (filtreActuel === 'disponible') return !livre.prete;
  if (filtreActuel === 'prete') return livre.prete;
  return true;
}

function correspondALaRecherche(livre) {
  if (!rechercheActuelle) return true;
  const cible = `${livre.titre} ${livre.auteur}`.toLowerCase();
  return cible.includes(rechercheActuelle);
}

function creerCarteLivre(livre, numero) {
  const couvertureHtml = (livre.couverture && urlImageValide(livre.couverture))
    ? `<img src="${escapeHtml(livre.couverture)}" alt="Couverture de ${escapeHtml(livre.titre)}" class="carte-couverture" loading="lazy">`
    : creerCouverturePlaceholder(livre.titre, false);

  return `
    <article class="carte-livre" data-id="${escapeHtml(livre.id)}">
      <div class="carte-image-wrap">
        <span class="carte-numero">N&deg; ${String(numero).padStart(3, '0')}</span>
        ${couvertureHtml}
        <span class="badge ${livre.prete ? 'badge-prete' : 'badge-dispo'}">${livre.prete ? 'Prêté' : 'Disponible'}</span>
      </div>
      <div class="carte-contenu">
        <h3 class="carte-titre">${escapeHtml(livre.titre)}</h3>
        <p class="carte-auteur">${escapeHtml(livre.auteur)}</p>
        ${livre.prete ? `<p class="carte-emprunteur">Chez ${escapeHtml(livre.emprunteur || '?')}</p>` : ''}
        <div class="carte-actions">
          <button class="btn-icon" data-action="consulter" title="Consulter" aria-label="Consulter ce livre">👁️</button>
          <button class="btn-icon" data-action="pret" title="${livre.prete ? 'Marquer comme rendu' : 'Prêter'}" aria-label="${livre.prete ? 'Marquer comme rendu' : 'Prêter ce livre'}">${livre.prete ? '↩️' : '🤝'}</button>
          <button class="btn-icon" data-action="modifier" title="Modifier" aria-label="Modifier ce livre">✏️</button>
          <button class="btn-icon" data-action="supprimer" title="Supprimer" aria-label="Supprimer ce livre">🗑️</button>
        </div>
      </div>
    </article>
  `;
}

function creerCouverturePlaceholder(titre, grande) {
  const lettre = (titre || '?').trim().charAt(0).toUpperCase() || '?';
  const teinte = TEINTES_PLACEHOLDER[Math.abs(hashCode(titre || '')) % TEINTES_PLACEHOLDER.length];
  const classe = grande ? 'detail-couverture-placeholder' : 'carte-couverture carte-couverture-placeholder';
  return `<div class="${classe}" style="background:${teinte}">${escapeHtml(lettre)}</div>`;
}

function mettreAJourStats() {
  document.getElementById('stat-total').textContent = livres.length;
  document.getElementById('stat-dispo').textContent = livres.filter(l => !l.prete).length;
  document.getElementById('stat-pretes').textContent = livres.filter(l => l.prete).length;
}

// ==================== ÉCOUTEURS D'ÉVÉNEMENTS ====================

function initEcouteurs() {
  document.getElementById('btn-ajouter').addEventListener('click', () => ouvrirFormulaire());
  document.getElementById('grille-livres').addEventListener('click', gererClicGrille);

  document.getElementById('form-livre').addEventListener('submit', gererSoumissionFormulaire);
  document.getElementById('fermer-modal-form').addEventListener('click', fermerFormulaire);
  document.getElementById('annuler-form').addEventListener('click', fermerFormulaire);
  document.getElementById('input-cover-url').addEventListener('input', gererChangementUrlCouverture);
  document.getElementById('input-cover-file').addEventListener('change', gererChangementFichierCouverture);

  document.getElementById('fermer-modal-detail').addEventListener('click', fermerDetail);

  document.getElementById('form-pret').addEventListener('submit', gererSoumissionPret);
  document.getElementById('fermer-modal-pret').addEventListener('click', fermerModalPret);
  document.getElementById('annuler-pret').addEventListener('click', fermerModalPret);

  document.getElementById('recherche').addEventListener('input', (e) => {
    rechercheActuelle = e.target.value.trim().toLowerCase();
    rendreLivres();
  });

  document.querySelectorAll('.filtre-btn').forEach(bouton => {
    bouton.addEventListener('click', () => {
      document.querySelectorAll('.filtre-btn').forEach(b => b.classList.remove('actif'));
      bouton.classList.add('actif');
      filtreActuel = bouton.dataset.filtre;
      rendreLivres();
    });
  });

  // Fermer une modale en cliquant sur son fond sombre
  document.getElementById('modal-form').addEventListener('click', (e) => {
    if (e.target.id === 'modal-form') fermerFormulaire();
  });
  document.getElementById('modal-detail').addEventListener('click', (e) => {
    if (e.target.id === 'modal-detail') fermerDetail();
  });
  document.getElementById('modal-pret').addEventListener('click', (e) => {
    if (e.target.id === 'modal-pret') fermerModalPret();
  });

  // Fermer la modale ouverte avec la touche Échap
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('modal-pret').hidden) fermerModalPret();
    else if (!document.getElementById('modal-detail').hidden) fermerDetail();
    else if (!document.getElementById('modal-form').hidden) fermerFormulaire();
  });
}

function gererClicGrille(e) {
  const carte = e.target.closest('.carte-livre');
  if (!carte) return;
  const livre = livres.find(l => l.id === carte.dataset.id);
  if (!livre) return;

  const bouton = e.target.closest('[data-action]');
  if (bouton) {
    const action = bouton.dataset.action;
    if (action === 'consulter') ouvrirDetail(livre);
    else if (action === 'pret') gererPret(livre);
    else if (action === 'modifier') ouvrirFormulaire(livre);
    else if (action === 'supprimer') supprimerLivre(livre);
    return;
  }

  // Un clic ailleurs sur la fiche ouvre aussi le détail du livre
  if (!e.target.closest('.carte-actions')) ouvrirDetail(livre);
}

// ==================== FORMULAIRE AJOUT / MODIFICATION ====================

function ouvrirFormulaire(livre = null) {
  livreEnEdition = livre ? livre.id : null;
  couvertureTemporaire = livre ? livre.couverture : '';

  document.getElementById('modal-form-titre').textContent = livre ? 'Modifier le livre' : 'Ajouter un livre';
  document.getElementById('valider-form').textContent = livre ? 'Enregistrer les modifications' : 'Ajouter le livre';

  document.getElementById('input-titre').value = livre ? livre.titre : '';
  document.getElementById('input-auteur').value = livre ? livre.auteur : '';
  document.getElementById('input-genre').value = livre ? (livre.genre || '') : '';
  document.getElementById('input-resume').value = livre ? (livre.resume || '') : '';
  document.getElementById('input-cover-url').value = '';
  document.getElementById('input-cover-file').value = '';

  mettreAJourApercuCouverture();

  document.getElementById('modal-form').hidden = false;
  document.getElementById('input-titre').focus();
}

function fermerFormulaire() {
  document.getElementById('modal-form').hidden = true;
  document.getElementById('form-livre').reset();
  livreEnEdition = null;
  couvertureTemporaire = null;
}

function gererChangementUrlCouverture(e) {
  const url = e.target.value.trim();
  if (!url) return;
  document.getElementById('input-cover-file').value = '';
  couvertureTemporaire = url;
  mettreAJourApercuCouverture();
}

function gererChangementFichierCouverture(e) {
  const fichier = e.target.files[0];
  if (!fichier) return;
  if (!fichier.type.startsWith('image/')) {
    afficherToast('Merci de choisir un fichier image');
    e.target.value = '';
    return;
  }
  document.getElementById('input-cover-url').value = '';
  traiterFichierImage(fichier, (dataUrl) => {
    couvertureTemporaire = dataUrl;
    mettreAJourApercuCouverture();
  });
}

function mettreAJourApercuCouverture() {
  const img = document.getElementById('apercu-image');
  const texte = document.getElementById('apercu-texte');
  if (couvertureTemporaire && urlImageValide(couvertureTemporaire)) {
    img.src = couvertureTemporaire;
    img.hidden = false;
    texte.hidden = true;
  } else {
    img.hidden = true;
    texte.hidden = false;
  }
}

function gererSoumissionFormulaire(e) {
  e.preventDefault();
  const titre = document.getElementById('input-titre').value.trim();
  const auteur = document.getElementById('input-auteur').value.trim();
  const genre = document.getElementById('input-genre').value.trim();
  const resume = document.getElementById('input-resume').value.trim();

  if (!titre || !auteur) {
    afficherToast('Le titre et l\'auteur sont obligatoires');
    return;
  }

  if (livreEnEdition) {
    const livre = livres.find(l => l.id === livreEnEdition);
    if (livre) {
      livre.titre = titre;
      livre.auteur = auteur;
      livre.genre = genre;
      livre.resume = resume;
      if (couvertureTemporaire) livre.couverture = couvertureTemporaire;
    }
    afficherToast('Livre modifié ✓');
  } else {
    livres.unshift({
      id: genererId(), titre, auteur, genre, resume,
      couverture: couvertureTemporaire || '',
      prete: false, emprunteur: '', datePret: '',
      dateAjout: new Date().toISOString()
    });
    afficherToast('Livre ajouté à la bibliothèque ✓');
  }

  sauvegarderLivres();
  rendreLivres();
  fermerFormulaire();
}

// ==================== DÉTAIL D'UN LIVRE ====================

function ouvrirDetail(livre) {
  const contenu = document.getElementById('detail-contenu');
  const couvertureHtml = (livre.couverture && urlImageValide(livre.couverture))
    ? `<img src="${escapeHtml(livre.couverture)}" alt="Couverture de ${escapeHtml(livre.titre)}" class="detail-couverture">`
    : creerCouverturePlaceholder(livre.titre, true);

  contenu.innerHTML = `
    <div class="detail-grille">
      <div class="detail-image-col">${couvertureHtml}</div>
      <div class="detail-info-col">
        <h2>${escapeHtml(livre.titre)}</h2>
        <p class="detail-auteur">${escapeHtml(livre.auteur)}</p>
        <div class="detail-badges">
          ${livre.genre ? `<span class="detail-genre">${escapeHtml(livre.genre)}</span>` : ''}
          <span class="badge ${livre.prete ? 'badge-prete' : 'badge-dispo'} badge-detail">${livre.prete ? 'Prêté' : 'Disponible'}</span>
        </div>
        <h4>Résumé</h4>
        <p class="detail-resume">${livre.resume ? escapeHtml(livre.resume) : 'Pas encore de résumé pour ce livre.'}</p>
        ${livre.prete ? `
          <div class="fiche-pret">
            <p>EMPRUNTÉ PAR&nbsp;: ${escapeHtml(livre.emprunteur)}</p>
            <p>DEPUIS LE&nbsp;: ${formaterDate(livre.datePret)}</p>
          </div>
        ` : ''}
        <div class="detail-actions">
          <button class="btn btn-laiton" id="detail-btn-pret">${livre.prete ? '↩️ Marquer comme rendu' : '🤝 Prêter ce livre'}</button>
          <button class="btn btn-discret" id="detail-btn-modifier">✏️ Modifier</button>
          <button class="btn btn-discret" id="detail-btn-supprimer">🗑️ Supprimer</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('detail-btn-pret').addEventListener('click', () => { fermerDetail(); gererPret(livre); });
  document.getElementById('detail-btn-modifier').addEventListener('click', () => { fermerDetail(); ouvrirFormulaire(livre); });
  document.getElementById('detail-btn-supprimer').addEventListener('click', () => { fermerDetail(); supprimerLivre(livre); });

  document.getElementById('modal-detail').hidden = false;
}

function fermerDetail() {
  document.getElementById('modal-detail').hidden = true;
}

// ==================== PRÊT / RETOUR ====================

function gererPret(livre) {
  if (livre.prete) {
    if (confirm(`Marquer « ${livre.titre} » comme rendu ?`)) {
      livre.prete = false;
      livre.emprunteur = '';
      livre.datePret = '';
      sauvegarderLivres();
      rendreLivres();
      afficherToast('Livre marqué comme disponible ✓');
    }
  } else {
    livreAPreter = livre.id;
    document.getElementById('input-emprunteur').value = '';
    document.getElementById('input-date-pret').value = new Date().toISOString().slice(0, 10);
    document.getElementById('modal-pret').hidden = false;
    document.getElementById('input-emprunteur').focus();
  }
}

function gererSoumissionPret(e) {
  e.preventDefault();
  const livre = livres.find(l => l.id === livreAPreter);
  if (!livre) return;

  const emprunteur = document.getElementById('input-emprunteur').value.trim();
  if (!emprunteur) {
    afficherToast('Merci d\'indiquer le nom de l\'emprunteur');
    return;
  }
  const date = document.getElementById('input-date-pret').value || new Date().toISOString().slice(0, 10);

  livre.prete = true;
  livre.emprunteur = emprunteur;
  livre.datePret = date;

  sauvegarderLivres();
  rendreLivres();
  fermerModalPret();
  afficherToast(`Livre prêté à ${emprunteur} ✓`);
}

function fermerModalPret() {
  document.getElementById('modal-pret').hidden = true;
  document.getElementById('form-pret').reset();
  livreAPreter = null;
}

// ==================== SUPPRESSION ====================

function supprimerLivre(livre) {
  if (confirm(`Supprimer définitivement « ${livre.titre} » de votre bibliothèque ?`)) {
    livres = livres.filter(l => l.id !== livre.id);
    sauvegarderLivres();
    rendreLivres();
    afficherToast('Livre supprimé');
  }
}

// ==================== UTILITAIRES ====================

function genererId() {
  return 'livre-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

// Échappe les caractères spéciaux pour éviter d'injecter du HTML depuis
// un titre, un nom d'emprunteur, etc. (protection XSS de base).
function escapeHtml(texte) {
  if (texte === null || texte === undefined) return '';
  return String(texte)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// N'autorise que les URLs http(s) ou les images encodées en base64,
// pour éviter qu'une URL "javascript:" ne soit utilisée comme couverture.
function urlImageValide(url) {
  if (!url) return false;
  return /^(https?:\/\/|data:image\/)/i.test(url.trim());
}

function hashCode(texte) {
  let hash = 0;
  for (let i = 0; i < texte.length; i++) {
    hash = texte.charCodeAt(i) + ((hash << 5) - hash);
  }
  return hash;
}

function formaterDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Redimensionne et compresse l'image importée avant de la stocker,
// pour que le localStorage ne se remplisse pas trop vite.
function traiterFichierImage(fichier, callback) {
  const lecteur = new FileReader();
  lecteur.onload = (e) => {
    const image = new Image();
    image.onload = () => {
      const largeurMax = 380;
      const ratio = Math.min(1, largeurMax / image.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * ratio);
      canvas.height = Math.round(image.height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.72));
    };
    image.onerror = () => afficherToast('Impossible de lire cette image');
    image.src = e.target.result;
  };
  lecteur.onerror = () => afficherToast('Impossible de lire ce fichier');
  lecteur.readAsDataURL(fichier);
}

let toastTimeout;
function afficherToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('toast-visible'));
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('toast-visible');
    setTimeout(() => { toast.hidden = true; }, 250);
  }, 2600);
}
