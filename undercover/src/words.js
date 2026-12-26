'use strict';

// Curated bilingual (EN + FR) secret word pairs for Undercover.
// Format: [enA, enB, frA, frB, sharedCluesEn, sharedCluesFr]
// Either side can be randomly assigned as Civilian vs Undercover so players can't memorize sides!

const PAIRS = [
  ['Coffee', 'Tea', 'Café', 'Thé', ['Hot drink', 'Morning', 'Cup', 'Caffeine'], ['Boisson chaude', 'Matin', 'Tasse', 'Réveil']],
  ['Cat', 'Dog', 'Chat', 'Chien', ['Pet', 'Four legs', 'Fur', 'Home'], ['Animal de compagnie', 'Quatre pattes', 'Poils', 'Maison']],
  ['Pizza', 'Burger', 'Pizza', 'Burger', ['Fast food', 'Cheese', 'Round', 'Delivery'], ['Fast-food', 'Fromage', 'Chaud', 'Livraison']],
  ['Beach', 'Pool', 'Plage', 'Piscine', ['Swim', 'Summer', 'Sun', 'Water'], ['Nager', 'Été', 'Soleil', 'Eau']],
  ['Guitar', 'Piano', 'Guitare', 'Piano', ['Music', 'Instrument', 'Concert', 'Notes'], ['Musique', 'Instrument', 'Concert', 'Mélodie']],
  ['Train', 'Bus', 'Train', 'Bus', ['Transport', 'Ticket', 'Station', 'Passengers'], ['Transport', 'Billet', 'Arrêt', 'Voyage']],
  ['Apple', 'Pear', 'Pomme', 'Poire', ['Fruit', 'Tree', 'Sweet', 'Orchard'], ['Fruit', 'Arbre', 'Sucré', 'Verger']],
  ['Sun', 'Moon', 'Soleil', 'Lune', ['Sky', 'Bright', 'Round', 'Space'], ['Ciel', 'Brille', 'Rond', 'Espace']],
  ['Football', 'Basketball', 'Football', 'Basket', ['Ball', 'Team sport', 'Stadium', 'Match'], ['Ballon', 'Sport collectif', 'Stade', 'Match']],
  ['Movie', 'Series', 'Film', 'Série', ['Screen', 'Actors', 'Popcorn', 'Story'], ['Écran', 'Acteurs', 'Pop-corn', 'Histoire']],
  ['Mountain', 'Volcano', 'Montagne', 'Volcan', ['High', 'Peak', 'Nature', 'Climb'], ['Haut', 'Sommet', 'Nature', 'Roche']],
  ['Chocolate', 'Caramel', 'Chocolat', 'Caramel', ['Sweet', 'Dessert', 'Brown', 'Melts'], ['Sucré', 'Dessert', 'Marron', 'Fondant']],
  ['Glasses', 'Sunglasses', 'Lunettes', 'Lunettes de soleil', ['Face', 'Eyes', 'Frames', 'Vision'], ['Visage', 'Yeux', 'Monture', 'Voir']],
  ['Pen', 'Pencil', 'Stylo', 'Crayon', ['Write', 'School', 'Paper', 'Desk'], ['Écrire', 'École', 'Papier', 'Bureau']],
  ['King', 'President', 'Roi', 'Président', ['Leader', 'Country', 'Palace', 'Power'], ['Chef', 'Pays', 'Palais', 'Pouvoir']],
  ['Vampire', 'Zombie', 'Vampire', 'Zombie', ['Monster', 'Horror', 'Night', 'Bite'], ['Monstre', 'Horreur', 'Nuit', 'Morsure']],
  ['Doctor', 'Nurse', 'Médecin', 'Infirmier', ['Hospital', 'Health', 'White coat', 'Care'], ['Hôpital', 'Santé', 'Soins', 'Blouse']],
  ['Lion', 'Tiger', 'Lion', 'Tigre', ['Wild', 'Big cat', 'Predator', 'Roar'], ['Sauvage', 'Félin', 'Prédateur', 'Rugir']],
  ['Bike', 'Scooter', 'Vélo', 'Trottinette', ['Two wheels', 'Street', 'Ride', 'Handlebar'], ['Deux roues', 'Rue', 'Guidon', 'Balade']],
  ['Bread', 'Croissant', 'Pain', 'Croissant', ['Bakery', 'Flour', 'Breakfast', 'Warm'], ['Boulangerie', 'Farine', 'Petit-déjeuner', 'Chaud']],
  ['Snow', 'Rain', 'Neige', 'Pluie', ['Weather', 'Clouds', 'Winter', 'Wet'], ['Météo', 'Nuages', 'Dehors', 'Froid']],
  ['Boat', 'Submarine', 'Bateau', 'Sous-marin', ['Ocean', 'Captain', 'Hull', 'Sail'], ['Océan', 'Capitaine', 'Mer', 'Voyage']],
  ['Sword', 'Shield', 'Épée', 'Bouclier', ['Knight', 'Medieval', 'Metal', 'Battle'], ['Chevalier', 'Médiéval', 'Métal', 'Combat']],
  ['Honey', 'Jam', 'Miel', 'Confiture', ['Jar', 'Toast', 'Sweet', 'Sticky'], ['Pot', 'Tartine', 'Sucré', 'Collant']],
  ['Chair', 'Sofa', 'Chaise', 'Canapé', ['Sit', 'Furniture', 'Room', 'Comfort'], ['S\'asseoir', 'Meuble', 'Salon', 'Confort']],
  ['Watch', 'Clock', 'Montre', 'Horloge', ['Time', 'Hands', 'Numbers', 'Tick'], ['Heure', 'Aiguilles', 'Chiffres', 'Temps']],
  ['Gold', 'Diamond', 'Or', 'Diamant', ['Valuable', 'Shiny', 'Jewelry', 'Ring'], ['Précieux', 'Brille', 'Bijou', 'Bague']],
  ['Pirate', 'Ninja', 'Pirate', 'Ninja', ['Stealth', 'Adventure', 'Weapon', 'Legend'], ['Aventure', 'Légende', 'Arme', 'Discret']],
  ['Forest', 'Jungle', 'Forêt', 'Jungle', ['Trees', 'Green', 'Wild', 'Leaves'], ['Arbres', 'Vert', 'Sauvage', 'Feuilles']],
  ['Ice cream', 'Yogurt', 'Glace', 'Yaourt', ['Cold', 'Spoon', 'Dairy', 'Dessert'], ['Froid', 'Cuillère', 'Lait', 'Dessert']],
  ['Book', 'Magazine', 'Livre', 'Magazine', ['Pages', 'Read', 'Cover', 'Words'], ['Pages', 'Lire', 'Couverture', 'Texte']],
  ['Plane', 'Helicopter', 'Avion', 'Hélicoptère', ['Fly', 'Pilot', 'Sky', 'Airport'], ['Voler', 'Pilote', 'Ciel', 'Air']],
  ['Hotel', 'Camping', 'Hôtel', 'Camping', ['Vacation', 'Sleep', 'Travel', 'Stay'], ['Vacances', 'Dormir', 'Voyage', 'Nuit']],
  ['Violin', 'Cello', 'Violon', 'Violoncelle', ['Strings', 'Bow', 'Orchestra', 'Wood'], ['Cordes', 'Archet', 'Orchestre', 'Bois']],
  ['Lemon', 'Orange', 'Citron', 'Orange', ['Citrus', 'Juice', 'Vitamin', 'Peel'], ['Agrume', 'Jus', 'Vitamine', 'Fruit']],
  ['Shark', 'Whale', 'Requin', 'Baleine', ['Ocean', 'Huge', 'Fins', 'Deep'], ['Océan', 'Géant', 'Nageoires', 'Mer']],
  ['Mirror', 'Window', 'Miroir', 'Fenêtre', ['Glass', 'Frame', 'Wall', 'Clear'], ['Verre', 'Cadre', 'Mur', 'Reflet']],
  ['Shoes', 'Boots', 'Chaussures', 'Bottes', ['Feet', 'Walk', 'Pair', 'Laces'], ['Pieds', 'Marcher', 'Paire', 'Semelle']],
  ['Castle', 'Palace', 'Château', 'Palais', ['Royal', 'Stone', 'Historic', 'Huge'], ['Royal', 'Pierre', 'Historique', 'Grand']],
  ['Milk', 'Juice', 'Lait', 'Jus', ['Drink', 'Glass', 'Breakfast', 'Fridge'], ['Boisson', 'Verre', 'Frigo', 'Matin']],
  ['Actor', 'Singer', 'Acteur', 'Chanteur', ['Famous', 'Stage', 'Fans', 'Award'], ['Célèbre', 'Scène', 'Public', 'Star']],
  ['Hammer', 'Screwdriver', 'Marteau', 'Tournevis', ['Tool', 'Workshop', 'Build', 'Fix'], ['Outil', 'Bricolage', 'Réparer', 'Atelier']],
  ['River', 'Lake', 'Rivière', 'Lac', ['Fresh water', 'Nature', 'Fish', 'Shore'], ['Eau douce', 'Nature', 'Poissons', 'Rive']],
  ['Cake', 'Pie', 'Gâteau', 'Tarte', ['Bake', 'Oven', 'Slice', 'Dessert'], ['Four', 'Part', 'Dessert', 'Pâtisserie']],
  ['Hat', 'Cap', 'Chapeau', 'Casquette', ['Head', 'Wear', 'Fashion', 'Shade'], ['Tête', 'Porter', 'Mode', 'Soleil']],
  ['Phone', 'Tablet', 'Téléphone', 'Tablette', ['Screen', 'Touch', 'Apps', 'Battery'], ['Écran', 'Tactile', 'Batterie', 'Apps']],
  ['Chess', 'Checkers', 'Échecs', 'Dames', ['Board', 'Squares', 'Strategy', 'Two players'], ['Plateau', 'Cases', 'Stratégie', 'Deux joueurs']],
  ['Spider', 'Ant', 'Araignée', 'Fourmi', ['Tiny', 'Legs', 'Crawl', 'Nature'], ['Petit', 'Pattes', 'Insecte', 'Sol']],
  ['Fire', 'Lightning', 'Feu', 'Éclair', ['Bright', 'Hot', 'Danger', 'Energy'], ['Lumière', 'Chaud', 'Danger', 'Énergie']],
  ['Salt', 'Pepper', 'Sel', 'Poivre', ['Table', 'Seasoning', 'Kitchen', 'Shaker'], ['Table', 'Cuisine', 'Épice', 'Goût']],
  ['Soup', 'Salad', 'Soupe', 'Salade', ['Bowl', 'Starter', 'Vegetables', 'Healthy'], ['Bol', 'Entrée', 'Légumes', 'Repas']],
  ['Teacher', 'Coach', 'Professeur', 'Coach', ['Learn', 'Guide', 'Advice', 'Practice'], ['Apprendre', 'Conseils', 'Guider', 'Progrès']],
  ['Key', 'Password', 'Clé', 'Mot de passe', ['Unlock', 'Secret', 'Access', 'Safe'], ['Ouvrir', 'Secret', 'Accès', 'Sécurité']],
  ['Ghost', 'Alien', 'Fantôme', 'Extraterrestre', ['Mystery', 'Sci-fi', 'Spooky', 'Night'], ['Mystère', 'Étrange', 'Nuit', 'Légende']],
  ['Winter', 'Autumn', 'Hiver', 'Automne', ['Cold', 'Season', 'Coat', 'Short days'], ['Froid', 'Saison', 'Manteau', 'Feuilles']],
  ['Bridge', 'Tunnel', 'Pont', 'Tunnel', ['Cross', 'Road', 'Architecture', 'Travel'], ['Traverser', 'Route', 'Voyage', 'Passage']],
  ['Candle', 'Lamp', 'Bougie', 'Lampe', ['Light', 'Evening', 'Glow', 'Room'], ['Lumière', 'Soir', 'Éclairer', 'Pièce']],
  ['Paint', 'Drawing', 'Peinture', 'Dessin', ['Art', 'Canvas', 'Colors', 'Artist'], ['Art', 'Couleurs', 'Artiste', 'Créer']],
  ['Museum', 'Library', 'Musée', 'Bibliothèque', ['Quiet', 'Culture', 'Visit', 'History'], ['Calme', 'Culture', 'Visite', 'Histoire']],
  ['Balloon', 'Kite', 'Ballon', 'Cerf-volant', ['Wind', 'Air', 'String', 'Colorful'], ['Vent', 'Air', 'Fil', 'Couleurs']],
];

function pickPair(usedSet, rng = Math.random) {
  let pool = PAIRS.map((_, i) => i).filter(i => !usedSet.has(i));
  if (!pool.length) {
    usedSet.clear();
    pool = PAIRS.map((_, i) => i);
  }
  const idx = pool[Math.floor(rng() * pool.length)];
  usedSet.add(idx);
  const [enA, enB, frA, frB, cluesEn, cluesFr] = PAIRS[idx];
  const flip = rng() < 0.5;
  return {
    idx,
    civilian: { en: flip ? enB : enA, fr: flip ? frB : frA },
    undercover: { en: flip ? enA : enB, fr: flip ? frA : frB },
    clues: { en: cluesEn, fr: cluesFr },
  };
}

// Normalize a word for secret-word leak checks and Mr. White's guess comparison.
function normWord(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^(?:l['’]|le |la |les |un |une |des |the |an |a )/i, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordsMatch(guess, target) {
  const a = normWord(guess);
  const b = normWord(target);
  if (!a || !b) return false;
  if (a === b) return true;
  // Allow simple singular/plural 's' difference
  if (a.length > 3 && b.length > 3 && (a === `${b}s` || b === `${a}s`)) return true;
  return false;
}

module.exports = { PAIRS, pickPair, normWord, wordsMatch };
