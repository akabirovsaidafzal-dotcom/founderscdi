/*
 * Everyday A1–A2 vocabulary (Founders list, in the spirit of the English Vocabulary Profile's A1–A2 band).
 * A word on this list is never labelled above A2, however academic its topic, which is what used to
 * make basic words like "music" or "family" come out as C1.
 */
const LIST = `
a about above across action activity actor actress add address adult advice afraid after afternoon again age ago agree air airport all almost alone along already also always amazing among angry animal another answer any anyone anything apartment app apple area arm around arrive art article artist ask aunt autumn away
baby back bad bag bake ball banana band bank bar baseball basketball bath bathroom beach bean bear beautiful because become bed bedroom bee beef before begin behind believe below best better between bicycle big bike bill bird birthday biscuit black blog blood blue board boat body boil book boot bored boring born borrow boss both bottle bottom bowl box boy boyfriend brain bread break breakfast bridge bright bring brother brown brush build building burger bus business busy but butter buy
cafe cake call camera camp can capital car card care careful carrot carry cartoon case cash castle cat catch cause ceiling centre center chair chance change channel cheap check cheese chef chicken child children chips chocolate choose church cinema city class classroom clean clear clever click climb clock close clothes cloud cloudy club coat coffee cold collect college colour color come comedy comfortable common company compare computer concert cook cooker cool copy corner correct cost could country countryside course cousin cow crazy cream create crowd cry cup cupboard cut cycle
dad daily dance dancer dangerous dark date daughter day dead dear decide deep delicious dentist desert design desk diary dictionary die diet difference different difficult dinner dirty dish do doctor dog dollar door double down download draw drawing dream dress drink drive driver drop dry during
each ear early earn earth easy eat egg either elephant else email empty end engine enjoy enough enter euro evening event ever every everybody everyone everything everywhere exam example excellent exciting excuse exercise expensive explain extra eye
face fact factory fail fall family famous fan far farm farmer fashion fast fat father favourite favorite feel few field fight file fill film final find fine finger finish fire first fish fit flat flight floor flower fly follow food foot football for forest forget fork form free fresh friend friendly from front fruit full fun funny future
game garden gas get gift girl girlfriend give glass go goal gold good grandfather grandmother grandparent grass great green grey ground group grow guess guest guide guitar gym
hair half hall hand happen happy hard hat hate have head health healthy hear heart heat heavy hello help here hero high hill history hobby hold holiday home homework hope horse hospital hot hotel hour house how however huge human hungry hurry hurt husband
ice idea if ill important in include inside interest interested interesting internet into invite island it
jacket jam jeans job join joke juice jump just
keep key kick kid kill kind king kitchen knife know
lake lamp land language laptop large last late later laugh learn leave left leg lemon less lesson let letter library lie life light like line lion list listen little live long look lose lot loud love lovely low luck lunch
machine magazine main make man manager many map market married match maths meal mean meat medicine meet meeting member menu message metal middle midnight milk mind minute miss mistake mobile model modern moment money month moon more morning most mother motorbike mountain mouse mouth move movie much museum music musician must
name nature near nearly neck need neighbour neighbor never new news newspaper next nice night nobody noise noisy north nose note nothing notice now number nurse
ocean of off offer office often oil old on once online only open or orange order other outside over own
page pain paint painter painting pair paper parent park part partner party pass passenger passport past pay pen pencil people pepper perfect person pet phone photo photograph photographer piano picture piece pink pizza place plan plane planet plant plastic plate play player please pocket poem point police polite pool poor post potato pound practice practise present pretty price prize probably problem programme program project pull purple push put
quarter queen question quick quickly quiet quite
radio rain rainy read ready real really reason red relax remember rent repair repeat reply report rest restaurant return rice rich ride right ring river road rock room rule run
sad safe salad salt same sand sandwich save say school science scientist sea season seat second see sell send sentence serious shape share sheep shirt shoe shop shopping short should show shower sick side sign simple sing singer single sister sit size skate ski skill skirt sky sleep slow small smart smell smile snake snow sock sofa soft some someone something sometimes son song soon sorry sound soup south space speak special spell spend sport spring square staff stage stairs stamp star start station stay steal step stop store storm story straight strange street strong student study stupid style subject sugar summer sun sunny supermarket sure surprise sweater sweet swim swimming
table take talk tall taste taxi tea teach teacher team teenager telephone television tell tennis terrible test text thank theatre theater then thing think thirsty through ticket tidy tired toast today together toilet tomato tomorrow tonight tooth top tour tourist towel town toy traffic train travel tree trip trousers true try turn tv twice type
umbrella uncle under understand until up use useful usually
vacation vegetable very video view village visit visitor voice volleyball
wait waiter walk wall want warm wash watch water way wear weather website wedding week weekend welcome well west wet what wheel when where which while white who why wide wife wild win window windy winter wish with without woman wonderful wood word work worker world worry write writer wrong
year yellow yesterday young
zero zoo
`;

const CORE = new Set(LIST.trim().split(/\s+/));

/** Plural / past / -ing forms of a listed word count too (songs, cooked, dancing). */
export function isCoreWord(w: string) {
 const x = w.toLowerCase().trim();
 if (CORE.has(x)) return true;
 const stems = [x.replace(/ies$/, "y"), x.replace(/es$/, ""), x.replace(/s$/, ""), x.replace(/ed$/, ""), x.replace(/ed$/, "e"), x.replace(/ing$/, ""), x.replace(/ing$/, "e"), x.replace(/(.)\1ing$/, "$1"), x.replace(/(.)\1ed$/, "$1")];
 return stems.some((s) => s.length > 1 && CORE.has(s));
}
