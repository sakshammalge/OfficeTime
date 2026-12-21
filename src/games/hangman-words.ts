export type HangmanTheme = { id: string; label: string; words: string[] }

export const hangmanThemes: HangmanTheme[] = [
  {
    id: 'screen', label: 'Movies & TV', words: [
      'popcorn', 'blockbuster', 'sequel', 'trailer', 'director', 'screenplay', 'cliffhanger', 'sitcom', 'documentary', 'cartoon',
      'red carpet', 'box office', 'opening night', 'plot twist', 'special effects', 'stunt double', 'film festival', 'movie marathon', 'theme song', 'season finale',
      'happy ending', 'leading role', 'supporting actor', 'film crew', 'sound track', 'drive-in', 'talk show', 'game show', 'reality show', 'late night',
      'costume drama', 'animation', 'subtitles', 'remake', 'spin-off', 'binge watching', 'cinema', 'matinee', 'script', 'curtain call',
    ],
  },
  {
    id: 'animals', label: 'Animals', words: [
      'elephant', 'giraffe', 'penguin', 'dolphin', 'kangaroo', 'octopus', 'hedgehog', 'flamingo', 'chameleon', 'squirrel',
      'polar bear', 'sea turtle', 'tree frog', 'snow leopard', 'blue whale', 'red panda', 'honey bee', 'barn owl', 'sea horse', 'grey wolf',
      'zebra', 'cheetah', 'peacock', 'beaver', 'koala', 'lobster', 'raccoon', 'walrus', 'ostrich', 'jellyfish',
      'bald eagle', 'monarch butterfly', 'guinea pig', 'arctic fox', 'sloth', 'hummingbird', 'porcupine', 'orangutan', 'seagull', 'lady-bug',
    ],
  },
  {
    id: 'office', label: 'Office life', words: [
      'deadline', 'meeting', 'spreadsheet', 'stapler', 'printer', 'cubicle', 'promotion', 'agenda', 'budget', 'presentation',
      'coffee break', 'water cooler', 'team lunch', 'sick day', 'work from home', 'conference call', 'status update', 'job interview', 'business card', 'lunch break',
      'inbox zero', 'sticky note', 'whiteboard', 'paper clip', 'office chair', 'desk lamp', 'name tag', 'day off', 'project plan', 'team player',
      'calendar invite', 'follow-up', 'brainstorm', 'overtime', 'reply all', 'slide deck', 'keyboard', 'break room', 'fire drill', 'expense report',
    ],
  },
]
