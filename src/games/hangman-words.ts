export type HangmanTheme = { id: string; label: string; words: string[] }

export const hangmanThemes: HangmanTheme[] = [
  {
    id: 'screen', label: 'Movies & TV', words: [
      'popcorn', 'blockbuster', 'sequel', 'trailer', 'director', 'screenplay', 'cliffhanger', 'sitcom', 'documentary', 'cartoon',
      'red carpet', 'box office', 'opening night', 'plot twist', 'special effects', 'stunt double', 'film festival', 'movie marathon', 'theme song', 'season finale',
      'happy ending', 'leading role', 'supporting actor', 'film crew', 'soundtrack', 'drive-in', 'talk show', 'game show', 'reality show', 'late night',
      'costume drama', 'animation', 'subtitles', 'remake', 'spin-off', 'binge watching', 'cinema', 'matinee', 'script', 'curtain call',
      'superhero', 'villain', 'narrator', 'audition', 'premiere', 'voice actor', 'movie ticket', 'film reel', 'silent film', 'action hero',
      'opening credits', 'closing scene', 'award show', 'news anchor', 'remote control',
    ],
  },
  {
    id: 'animals', label: 'Animals', words: [
      'elephant', 'giraffe', 'penguin', 'dolphin', 'kangaroo', 'octopus', 'hedgehog', 'flamingo', 'chameleon', 'squirrel',
      'polar bear', 'sea turtle', 'tree frog', 'snow leopard', 'blue whale', 'red panda', 'honey bee', 'barn owl', 'sea horse', 'grey wolf',
      'zebra', 'cheetah', 'peacock', 'beaver', 'koala', 'lobster', 'raccoon', 'walrus', 'ostrich', 'jellyfish',
      'bald eagle', 'monarch butterfly', 'guinea pig', 'arctic fox', 'sloth', 'hummingbird', 'porcupine', 'orangutan', 'seagull', 'ladybug',
      'crocodile', 'rhinoceros', 'hippopotamus', 'gorilla', 'otter', 'meerkat', 'platypus', 'armadillo', 'toucan', 'manta ray',
      'komodo dragon', 'reindeer', 'firefly', 'grasshopper', 'king cobra',
    ],
  },
  {
    id: 'office', label: 'Office life', words: [
      'deadline', 'meeting', 'spreadsheet', 'stapler', 'printer', 'cubicle', 'promotion', 'agenda', 'budget', 'presentation',
      'coffee break', 'water cooler', 'team lunch', 'sick day', 'work from home', 'conference call', 'status update', 'job interview', 'business card', 'lunch break',
      'inbox zero', 'sticky note', 'whiteboard', 'paper clip', 'office chair', 'desk lamp', 'name tag', 'day off', 'project plan', 'team player',
      'calendar invite', 'follow-up', 'brainstorm', 'overtime', 'reply all', 'slide deck', 'keyboard', 'break room', 'fire drill', 'expense report',
      'headset', 'password', 'intern', 'timesheet', 'payday', 'elevator', 'parking space', 'training day', 'vending machine', 'filing cabinet',
      'video call', 'screen share', 'out of office', 'team building', 'annual review',
    ],
  },
  {
    id: 'food', label: 'Food & drink', words: [
      'pancakes', 'spaghetti', 'avocado', 'pineapple', 'strawberry', 'chocolate', 'cinnamon', 'croissant', 'dumplings', 'burrito',
      'lasagna', 'meatball', 'omelette', 'pretzel', 'sandwich', 'noodle soup', 'fried rice', 'apple pie', 'ice cream', 'maple syrup',
      'peanut butter', 'orange juice', 'green tea', 'hot cocoa', 'lemonade', 'milkshake', 'smoothie', 'cappuccino', 'mango lassi', 'garlic bread',
      'french fries', 'cheesecake', 'cupcake', 'watermelon', 'broccoli', 'mushroom', 'blueberry muffin', 'sushi roll', 'fruit salad', 'birthday cake',
    ],
  },
  {
    id: 'travel', label: 'Travel & places', words: [
      'passport', 'suitcase', 'boarding pass', 'airport', 'departure gate', 'window seat', 'road trip', 'railway station', 'ferry ride', 'backpack',
      'souvenir', 'itinerary', 'lighthouse', 'waterfall', 'mountain cabin', 'sandy beach', 'coral reef', 'desert oasis', 'rainforest', 'volcano',
      'glacier', 'national park', 'old town', 'city skyline', 'street market', 'art museum', 'ancient ruins', 'camping tent', 'sleeping bag', 'hotel lobby',
      'guidebook', 'postcard', 'travel adapter', 'hiking trail', 'hot air balloon', 'cable car', 'island hopping', 'Eiffel Tower', 'Taj Mahal', 'Grand Canyon',
    ],
  },
  {
    id: 'sports', label: 'Sports & games', words: [
      'football', 'basketball', 'cricket', 'badminton', 'table tennis', 'volleyball', 'swimming', 'marathon', 'gymnastics', 'archery',
      'fencing', 'surfing', 'skateboard', 'snowboarding', 'figure skating', 'horse riding', 'rock climbing', 'bowling', 'chess', 'checkmate',
      'jigsaw puzzle', 'crossword', 'board game', 'card game', 'video game', 'hide and seek', 'tug of war', 'relay race', 'high jump', 'long jump',
      'penalty kick', 'slam dunk', 'home run', 'hole in one', 'goalkeeper', 'referee', 'scoreboard', 'championship', 'gold medal', 'trophy',
    ],
  },
  {
    id: 'science', label: 'Science & space', words: [
      'galaxy', 'asteroid', 'comet', 'meteor shower', 'black hole', 'solar system', 'milky way', 'space station', 'astronaut', 'rocket launch',
      'telescope', 'microscope', 'satellite', 'moon landing', 'orbit', 'gravity', 'eclipse', 'nebula', 'supernova', 'constellation',
      'atom', 'molecule', 'electron', 'magnet', 'electricity', 'chemistry', 'biology', 'physics', 'experiment', 'laboratory',
      'test tube', 'periodic table', 'photosynthesis', 'evolution', 'fossil', 'dinosaur', 'earthquake', 'rainbow', 'robotics', 'light year',
    ],
  },
]

// Not part of hangmanThemes: the list above keeps the default theme first.
export const surpriseTheme: HangmanTheme = { id: 'surprise', label: 'Surprise me', words: [...new Set(hangmanThemes.flatMap(theme => theme.words))] }
