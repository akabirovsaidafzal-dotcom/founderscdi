import type { LibraryExtras } from "../src/lib/db/schema";

/*
 * Starter library items. Videos and podcasts are public resources (TED, BBC Learning English) that are
 * embedded or linked, never copied: the timelines, key points, vocabulary and questions were written
 * for Founders from the official transcripts. The two articles are original Founders texts.
 */

export type LibrarySeed = {
  key: string;
  kind: "article" | "video" | "podcast";
  title: string;
  summary: string;
  body?: string;
  url?: string;
  thumbnailUrl?: string;
  skills: string[];
  level: string;
  band: number;
  minutes: number;
  extras: LibraryExtras;
};

export const LIBRARY: LibrarySeed[] = [
  {
    key: "ted-treasure-speak",
    kind: "video",
    title: "How to speak so that people want to listen — Julian Treasure",
    summary: "A sound expert's famous TED talk: the 7 habits that make people stop listening, the 4 foundations of powerful speech, and how to use your voice. Perfect for IELTS Speaking and Listening.",
    url: "https://www.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen",
    skills: ["listening", "speaking"],
    level: "B2–C1",
    band: 7,
    minutes: 10,
    extras: {
      source: { name: "TED · TEDGlobal 2013", url: "https://www.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen" },
      keyPoints: [
        "People stop listening because of seven habits: gossip, judging, negativity, complaining, excuses, exaggeration and dogmatism.",
        "Complaining is described as “viral misery” — it spreads bad feeling instead of energy.",
        "Powerful speech stands on four foundations that spell HAIL: Honesty, Authenticity, Integrity and Love.",
        "Honesty works best when it is combined with love — wishing people well.",
        "Your voice is a toolbox: register, timbre, prosody, pace, pitch and volume.",
        "Speaking from the chest gives authority; varied prosody avoids a boring monotone.",
        "Silence and slowing down are powerful tools — you don't need to fill pauses with “um”.",
        "Warm up your voice before anything important: a talk, an interview, a speech.",
      ],
      timeline: [
        { t: "00:05", label: "Why people often don't listen to us" },
        { t: "00:24", label: "The seven deadly sins of speaking" },
        { t: "00:40", label: "Sins 1–2: gossip and judging" },
        { t: "01:03", label: "Sins 3–4: negativity and complaining" },
        { t: "01:39", label: "Sin 5: excuses — the “blamethrower”" },
        { t: "01:54", label: "Sin 6: exaggeration that becomes lying" },
        { t: "02:15", label: "Sin 7: dogmatism — facts vs opinions" },
        { t: "02:32", label: "HAIL: four foundations of powerful speech" },
        { t: "03:10", label: "Honesty, authenticity, integrity, love explained" },
        { t: "04:08", label: "Your vocal toolbox: it's how you say it" },
        { t: "04:29", label: "Register — speaking from the chest" },
        { t: "05:07", label: "Timbre — rich, warm voices" },
        { t: "05:30", label: "Prosody — avoid monotone and “upspeak”" },
        { t: "06:12", label: "Pace and the power of silence" },
        { t: "06:35", label: "Pitch changes meaning" },
        { t: "06:47", label: "Volume, and why not to “sodcast”" },
        { t: "07:38", label: "Six vocal warm-up exercises (try them!)" },
        { t: "08:53", label: "A world of conscious speaking and listening" },
      ],
      vocab: [
        { word: "exhaustive", meaning: "complete; including every possible part", example: "This is not an exhaustive list, but it covers the main points." },
        { word: "penultimate", meaning: "second from last", example: "The penultimate chapter is the most exciting." },
        { word: "demean", meaning: "to make something seem less valuable or respected", example: "Overusing “awesome” demeans the word." },
        { word: "conflate", meaning: "to mix two different ideas as if they were the same", example: "Many people conflate facts with opinions." },
        { word: "authenticity", meaning: "the quality of being real and true to yourself", example: "Audiences respond to authenticity more than perfection." },
        { word: "integrity", meaning: "being honest and doing what you say you will do", example: "A leader with integrity keeps their promises." },
        { word: "temper (v.)", meaning: "to make something less strong or extreme", example: "Honesty tempered with kindness is easier to hear." },
        { word: "impart", meaning: "to pass on information or a quality", example: "Intonation imparts meaning beyond the words themselves." },
        { word: "monotonous", meaning: "boring because it never changes", example: "A monotonous voice makes listeners lose focus." },
        { word: "inconsiderately", meaning: "without thinking about other people", example: "He played music inconsiderately on the bus." },
      ],
      quiz: [
        { q: "How does the speaker describe complaining?", options: ["A harmless national hobby", "Viral misery", "A useful way to share problems", "A form of honesty"], answer: 1, why: "He calls complaining “viral misery” — it spreads unhappiness." },
        { q: "What does the L in HAIL stand for?", options: ["Listening", "Logic", "Love", "Loyalty"], answer: 2, why: "Honesty, Authenticity, Integrity and Love." },
        { q: "Why, according to the talk, do people vote for politicians with lower voices?", options: ["Lower voices are louder", "We link depth with power and authority", "Lower voices sound younger", "They speak more slowly"], answer: 1 },
        { q: "What is “dogmatism”, in the talk?", options: ["Talking too fast", "Confusing facts with opinions", "Speaking badly about someone absent", "Blaming other people"], answer: 1 },
        { q: "What does “sodcasting” mean?", options: ["Recording a podcast", "Imposing your sound on people around you carelessly", "Whispering to get attention", "Repeating the same story"], answer: 1 },
        { q: "If he could do only one warm-up exercise, which would it be?", options: ["Rolling an R", "The lip trill", "The siren", "Deep breathing"], answer: 2, why: "He says the pros call it the siren — from a high “we” to a low “aw”." },
      ],
      writingTask: "Some people believe that the way a message is delivered matters more than the message itself. To what extent do you agree or disagree?",
    },
  },
  {
    key: "ted-cutts-30-days",
    kind: "video",
    title: "Try something new for 30 days — Matt Cutts",
    summary: "A 3-minute classic about building habits through 30-day challenges. Short, clear and ideal for note-taking practice.",
    url: "https://www.ted.com/talks/matt_cutts_try_something_new_for_30_days",
    skills: ["listening", "speaking"],
    level: "B1–B2",
    band: 6,
    minutes: 4,
    extras: {
      source: { name: "TED · TED2011", url: "https://www.ted.com/talks/matt_cutts_try_something_new_for_30_days" },
      keyPoints: [
        "Thirty days is about the right length of time to add a new habit — or remove one.",
        "During the challenges, months felt more memorable instead of flying by.",
        "Harder challenges steadily built his self-confidence (cycling to work, climbing Kilimanjaro).",
        "Almost anything is possible for 30 days — even writing a 50,000-word novel (1,667 words a day).",
        "Small, sustainable changes are more likely to stick than big, extreme ones.",
      ],
      timeline: [
        { t: "00:03", label: "Feeling stuck in a rut — the 30-day idea" },
        { t: "00:34", label: "Lessons 1–2: time feels memorable, confidence grows" },
        { t: "01:08", label: "Climbing Mount Kilimanjaro" },
        { t: "01:19", label: "Lesson 3: you can do anything for 30 days — writing a novel" },
        { t: "02:06", label: "“I'm a novelist” — the reward" },
        { t: "02:21", label: "Lesson 4: small, sustainable changes stick" },
        { t: "02:45", label: "Your challenge: what are you waiting for?" },
      ],
      vocab: [
        { word: "stuck in a rut", meaning: "in a boring situation where nothing changes", example: "After two years in the same job, she felt stuck in a rut." },
        { word: "follow in someone's footsteps", meaning: "to do the same thing someone did before you", example: "He followed in his father's footsteps and became a doctor." },
        { word: "memorable", meaning: "easy to remember because it is special", example: "Travelling alone was the most memorable month of my life." },
        { word: "from scratch", meaning: "from the very beginning, with nothing prepared", example: "They built the business from scratch." },
        { word: "sleep-deprived", meaning: "not having had enough sleep", example: "Sleep-deprived students often perform worse in exams." },
        { word: "sustainable", meaning: "able to continue for a long time", example: "A sustainable diet is one you can follow for years." },
        { word: "stick (of a habit)", meaning: "to last and become permanent", example: "Small changes are more likely to stick." },
        { word: "give it a shot", meaning: "to try something", example: "I've never tried yoga, but I'll give it a shot." },
      ],
      quiz: [
        { q: "Why does the speaker think 30 days is a good length for a challenge?", options: ["It is the length of one month's salary", "It's about right to add or remove a habit", "Scientists proved it", "It is easy to remember"], answer: 1 },
        { q: "How many words a day are needed to write a 50,000-word novel in 30 days?", options: ["1,000", "1,500", "1,667", "2,000"], answer: 2 },
        { q: "What happened to his self-confidence?", options: ["It stayed the same", "It grew as the challenges got harder", "It fell after the novel", "It grew only after Kilimanjaro"], answer: 1 },
        { q: "Which changes were more likely to stick?", options: ["Big, crazy ones", "Ones done with friends", "Small, sustainable ones", "Ones that cost money"], answer: 2 },
        { q: "How does he describe the novel he wrote?", options: ["The next great American novel", "Awful", "Unfinished", "Published"], answer: 1, why: "He jokes that it is awful because he wrote it in a month." },
      ],
      writingTask: "Many people make big promises to change their habits but give up quickly. Why does this happen, and what can be done to make changes last?",
    },
  },
  {
    key: "bbc-6min-forgetting",
    kind: "podcast",
    title: "Why we forget the things we learn — BBC 6 Minute English",
    summary: "Two BBC presenters discuss memory, cramming and “deep learning” with useful vocabulary. A perfect 6-minute listening practice.",
    url: "https://downloads.bbc.co.uk/learningenglish/features/6min/211118_6min_english_forgetting_download.mp3",
    skills: ["listening"],
    level: "B1–B2",
    band: 6,
    minutes: 6,
    extras: {
      source: { name: "BBC Learning English · 6 Minute English", url: "https://www.bbc.co.uk/learningenglish/english/features/6-minute-english/ep-211118" },
      downloadUrl: "https://downloads.bbc.co.uk/learningenglish/features/6min/211118_6min_english_forgetting_download.mp3",
      downloadLabel: "Download the episode (MP3)",
      keyPoints: [
        "An educational neuroscientist gives two rules of memory: repetition is key, and we remember what we focus on.",
        "Something heard only once is hard to remember — unless you link it to something you already know.",
        "Students who cram the night before forget most of what they studied within three days.",
        "Education is moving from memorising many facts towards “deep learning” of fewer ideas.",
        "Listen for the quiz question about a record-breaking memory at the start — the answer comes at the end.",
      ],
      vocab: [
        { word: "photographic memory", meaning: "the ability to remember things in exact detail" },
        { word: "the odds of", meaning: "the chances that something will happen" },
        { word: "a one-off", meaning: "something that happens only once" },
        { word: "suck at (informal, US)", meaning: "to be bad at something" },
        { word: "memorise", meaning: "to learn something exactly so you can repeat it" },
        { word: "deep learning", meaning: "learning something so fully that you understand it and don't forget it" },
        { word: "cram", meaning: "to study a lot in a short time just before an exam" },
      ],
      quiz: [
        { q: "How many digits of pi did Chao Lu recite in 2005?", options: ["48,000", "68,000", "88,000", "100,000"], answer: 1 },
        { q: "What is Dr Horvath's first rule of memory?", options: ["Sleep well", "Repetition is key", "Write everything down", "Study in the morning"], answer: 1 },
        { q: "According to his research, how much do students who cram forget within 72 hours?", options: ["About 30%", "About half", "About 75%", "About 90%"], answer: 3 },
        { q: "What does “deep learning” mean in the programme?", options: ["Learning with computers", "Remembering as many facts as possible", "Understanding fewer things deeply and seeing them in new ways", "Studying late at night"], answer: 2 },
        { q: "How long did it take Chao Lu to recite all the digits?", options: ["About 6 hours", "About 12 hours", "Over 24 hours", "Two days"], answer: 2 },
      ],
      writingTask: "Some people think schools should focus on memorising facts, while others think they should teach students to think. Discuss both views and give your opinion.",
    },
  },
  {
    key: "bbc-6min-nuclear",
    kind: "podcast",
    title: "How green is nuclear energy? — BBC 6 Minute English",
    summary: "Is nuclear power a friend or foe of the climate? Two sides of the argument, with environment vocabulary that appears often in IELTS.",
    url: "https://downloads.bbc.co.uk/learningenglish/features/6min/211125_6min_english_nuclear_energy_download.mp3",
    skills: ["listening"],
    level: "B2",
    band: 6.5,
    minutes: 6,
    extras: {
      source: { name: "BBC Learning English · 6 Minute English", url: "https://www.bbc.co.uk/learningenglish/english/features/6-minute-english/ep-211125" },
      downloadUrl: "https://downloads.bbc.co.uk/learningenglish/features/6min/211125_6min_english_nuclear_energy_download.mp3",
      downloadLabel: "Download the episode (MP3)",
      keyPoints: [
        "Rising fuel prices and climate change have reopened the debate between renewables and nuclear power.",
        "A journalist argues that public fear of nuclear power comes from disasters like Chernobyl and is now out of date.",
        "Nuclear gives a steady supply of electricity, unlike wind and solar.",
        "A researcher argues that rising sea levels threaten nuclear stations, which are built near water.",
        "One country decided in 2011 to phase out nuclear power — listen for which one.",
      ],
      vocab: [
        { word: "renewables", meaning: "energy such as wind and solar that is replaced as fast as it is used" },
        { word: "phase (something) out", meaning: "to stop using something gradually" },
        { word: "vivid memories", meaning: "memories with strong feelings and clear images" },
        { word: "ingrained", meaning: "(of beliefs) held so strongly they are hard to change" },
        { word: "unique selling point (USP)", meaning: "the feature that makes something better than its competitors" },
        { word: "casualty", meaning: "a person or thing that suffers because of something else" },
      ],
      quiz: [
        { q: "Which country announced in 2011 that it would phase out nuclear power?", options: ["India", "Brazil", "Germany", "Japan"], answer: 2 },
        { q: "What does the journalist say about people's views of nuclear safety?", options: ["They are accurate", "They are ingrained and out of date", "They are mostly positive", "They changed after 2011"], answer: 1 },
        { q: "What advantage does nuclear have over renewables, according to the programme?", options: ["It is cheaper to build", "It produces a steady supply of power", "It creates no waste", "It needs no water"], answer: 1 },
        { q: "Why does the researcher think nuclear will suffer from climate change?", options: ["Uranium will run out", "Plants are built near water and sea levels are rising", "People will stop using electricity", "It produces too much carbon"], answer: 1 },
        { q: "About how much of Germany's electricity comes from renewables, according to the programme?", options: ["30%", "50%", "70%", "90%"], answer: 2 },
      ],
      writingTask: "Some people believe nuclear power is the best answer to climate change, while others think governments should invest only in renewable energy. Discuss both views and give your own opinion.",
    },
  },
  {
    key: "article-rooftop-farms",
    kind: "article",
    title: "Food from the rooftops: can cities feed themselves?",
    summary: "An original Founders reading text on urban farming, with C1 vocabulary and an IELTS-style mini test.",
    skills: ["reading", "writing"],
    level: "B2–C1",
    band: 7,
    minutes: 8,
    body: `Look up in many large cities today and you may notice something unexpected: lettuce, tomatoes and herbs growing where there was once only concrete. Urban farming — producing food inside the city — has moved from a hobby for enthusiasts to a serious topic for planners and governments.

Supporters put forward several arguments. The most obvious is distance. Most of the food in a supermarket has travelled a long way before it reaches the shelf, and every kilometre adds cost and emissions. Growing vegetables on a rooftop a few streets from the shop dramatically shortens that journey. Food that is picked in the morning and sold in the afternoon also tends to be fresher and to keep more of its flavour.

A second argument concerns the city itself. Rooftop gardens absorb rainwater that would otherwise rush into overloaded drains, and green roofs can keep buildings noticeably cooler in summer. Community gardens, meanwhile, give neighbours a reason to meet and share skills, which can be particularly valuable in areas where people rarely know the families living next door.

However, critics argue that the enthusiasm sometimes outweighs the evidence. Cities are densely populated, and even if every suitable roof were planted, it would be unrealistic to expect them to produce more than a small proportion of the food their residents consume. Staple crops such as wheat and rice need vast areas of land and are poorly suited to rooftops. Indoor “vertical farms”, which grow plants in stacked layers under artificial light, solve the space problem but consume large amounts of electricity — a cost that is only justified if the energy comes from clean sources.

There is also the question of who benefits. In some neighbourhoods, attractive new gardens have raised property prices, pushing out the very residents they were supposed to help. Experts therefore stress that urban farming works best as part of a wider food strategy rather than as a replacement for traditional agriculture.

Perhaps the most realistic conclusion is a modest one. Rooftop farms will not feed entire cities, but they can make urban diets fresher, buildings greener and communities stronger — and, just as importantly, they remind city dwellers where their food actually comes from.`,
    extras: {
      source: { name: "Founders English School · original text", url: "" },
      keyPoints: [
        "Urban farming shortens the distance food travels, cutting cost and emissions.",
        "Green roofs absorb rainwater, cool buildings and bring communities together.",
        "Cities cannot grow staple crops like wheat and rice at scale.",
        "Vertical farms save space but use a lot of electricity.",
        "Urban farming works best as part of a wider food strategy.",
      ],
      vocab: [
        { word: "put forward (an argument)", meaning: "to suggest an idea for people to consider", example: "Supporters put forward several arguments." },
        { word: "overloaded", meaning: "carrying more than it was designed for", example: "Rainwater rushes into overloaded drains." },
        { word: "outweigh", meaning: "to be greater or more important than", example: "The enthusiasm sometimes outweighs the evidence." },
        { word: "densely populated", meaning: "with very many people living in a small area", example: "Cities are densely populated." },
        { word: "staple crops", meaning: "basic foods eaten by most people, e.g. wheat and rice", example: "Staple crops need vast areas of land." },
        { word: "justified", meaning: "having a good reason", example: "The cost is only justified if the energy is clean." },
        { word: "modest", meaning: "not large; limited", example: "Perhaps the most realistic conclusion is a modest one." },
        { word: "city dwellers", meaning: "people who live in cities", example: "Farms remind city dwellers where food comes from." },
      ],
      quiz: [
        { q: "Food grown on city rooftops travels a shorter distance to shops.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 0 },
        { q: "Green roofs make buildings warmer in summer.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 1, why: "The text says green roofs keep buildings cooler." },
        { q: "Most city governments now require new buildings to have rooftop gardens.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 2 },
        { q: "Rice and wheat are well suited to rooftop farming.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 1 },
        { q: "What is the main problem with vertical farms, according to the writer?", options: ["They take up too much space", "They use large amounts of electricity", "Their food tastes worse", "They are too expensive to visit"], answer: 1 },
        { q: "What unexpected effect can new gardens have on some neighbourhoods?", options: ["They lower property prices", "They push out existing residents by raising prices", "They increase crime", "They reduce rainfall"], answer: 1 },
      ],
      writingTask: "Some people think cities should use more of their space to grow food. Do the advantages of this outweigh the disadvantages?",
    },
  },
  {
    key: "article-four-day-week",
    kind: "article",
    title: "Is the four-day week the future of work?",
    summary: "An original Founders reading text on working hours and productivity, with C1 vocabulary and a mini test.",
    skills: ["reading", "writing", "speaking"],
    level: "B2–C1",
    band: 7,
    minutes: 8,
    body: `For most of the last century, the five-day working week has been treated as a fact of life. Yet in recent years a growing number of companies have experimented with a radical alternative: four days of work for the same pay.

The idea rests on a simple observation. Time spent at a desk is not the same as time spent working productively. Long meetings, constant notifications and fatigue all reduce the value of each extra hour. Advocates argue that when employees know they have a shorter week, they plan their time more carefully, cut unnecessary tasks and concentrate harder. Many firms that have tried the model report that output stayed roughly the same, while staff described themselves as less stressed and more motivated.

Employers have practical reasons to be interested too. A shorter week can be a powerful tool for attracting and keeping talented people, particularly younger workers who place a high value on free time. Fewer sick days and lower staff turnover can save a company considerable sums, since recruiting and training replacements is expensive.

Nevertheless, the model is far from universally applicable. Hospitals, schools, shops and transport services must operate every day, so a four-day week for individual workers often requires complex rotas and additional staff. In such sectors, shortening hours without reducing service may simply raise costs. Sceptics also point out that early trials tend to involve companies that volunteered, which may make the results look better than they would be across the whole economy.

There is a further risk: compressed weeks can turn into longer, more exhausting days. If ten hours of work are squeezed into each remaining day, the benefits for well-being may disappear entirely. For this reason, supporters emphasise that the goal is to work smarter, not to fit the same hours into fewer days.

Whether the four-day week becomes the norm will probably depend less on ideology than on evidence. As more organisations publish their results, governments and employers will be in a better position to judge where it works, where it does not, and what the working week of the future should look like.`,
    extras: {
      source: { name: "Founders English School · original text", url: "" },
      keyPoints: [
        "Hours at a desk are not the same as productive hours.",
        "Trials often report similar output with less stress and more motivation.",
        "Shorter weeks help companies attract and keep talented staff.",
        "Services that run every day (hospitals, transport) find it harder to adopt.",
        "Squeezing the same hours into four days can remove the benefits.",
      ],
      vocab: [
        { word: "radical", meaning: "very new and different from what is usual", example: "a radical alternative to the five-day week" },
        { word: "rest on", meaning: "to be based on", example: "The idea rests on a simple observation." },
        { word: "advocate (n.)", meaning: "a person who publicly supports an idea", example: "Advocates argue that people concentrate harder." },
        { word: "staff turnover", meaning: "the rate at which employees leave and are replaced", example: "Lower staff turnover saves money." },
        { word: "universally applicable", meaning: "suitable for every situation", example: "The model is far from universally applicable." },
        { word: "sceptic", meaning: "a person who doubts that something is true or useful", example: "Sceptics point out the trials were voluntary." },
        { word: "compressed", meaning: "pressed into a smaller space or time", example: "Compressed weeks can mean exhausting days." },
        { word: "the norm", meaning: "what is usual or expected", example: "Will the four-day week become the norm?" },
      ],
      quiz: [
        { q: "Many companies in trials reported that output stayed roughly the same.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 0 },
        { q: "Younger workers usually prefer higher pay to more free time.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 1, why: "The text says younger workers place a high value on free time." },
        { q: "The four-day week was first introduced in Scandinavia.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: 2 },
        { q: "Why might trial results look better than reality, according to sceptics?", options: ["The trials were too short", "The companies volunteered to take part", "Workers were paid more", "Governments paid for the trials"], answer: 1 },
        { q: "What risk of compressed weeks does the writer mention?", options: ["Lower salaries", "Longer, more exhausting days", "More meetings", "Less free time at weekends"], answer: 1 },
        { q: "What does the writer think will decide the future of the four-day week?", options: ["Ideology", "Evidence", "Trade unions", "Technology alone"], answer: 1 },
      ],
      writingTask: "Some people believe a four-day working week would benefit both employees and employers. To what extent do you agree or disagree?",
    },
  },
];
