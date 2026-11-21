// Credits for resized recipe photographs documented in docs/recipe-seed-image-sources.md.
export interface RecipeImageCredit {
  title: string;
  creator: string;
  source: string;
  license: string;
  licenseUrl: string;
}

export const RECIPE_IMAGE_CREDITS: Readonly<Record<string, RecipeImageCredit>> = {
  "moroccan-chicken-tagine-lemon-olives.jpg": {
    "title": "Chicken Tagine with Preserved Lemon and Olives",
    "creator": "Foodista",
    "source": "https://commons.wikimedia.org/wiki/File:Moroccan_food-Chicken_tagine_with_preserved_lemons_and_olives-01.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
  },
  "moroccan-harira.jpg": {
    "title": "Harira",
    "creator": "AxlsPacific",
    "source": "https://commons.wikimedia.org/wiki/File:Maroka%C5%84ska_Harira_z_dodatkami.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "moroccan-chicken-pastilla.jpg": {
    "title": "Chicken Pastilla",
    "creator": "drea",
    "source": "https://commons.wikimedia.org/wiki/File:Pastilla_au_poulet.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/"
  },
  "moroccan-msemen.jpg": {
    "title": "Msemen",
    "creator": "Popo le Chien",
    "source": "https://commons.wikimedia.org/wiki/File:Msemmem.jpg",
    "license": "CC0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
  },
  "moroccan-zaalouk.jpg": {
    "title": "Zaalouk",
    "creator": "Arnaud 25",
    "source": "https://commons.wikimedia.org/wiki/File:Zaalouk_03.jpg",
    "license": "CC0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
  },
  "moroccan-baghrir.jpg": {
    "title": "Baghrir",
    "creator": "Tamorlan",
    "source": "https://commons.wikimedia.org/wiki/File:Beghrir_(Homemade).jpg",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/"
  },
  "moroccan-rfissa.jpg": {
    "title": "Rfissa",
    "creator": "kasparrox",
    "source": "https://commons.wikimedia.org/wiki/File:Rfissa_is_a_beyond_delicious_meal.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "moroccan-chebakia.jpg": {
    "title": "Chebakia",
    "creator": "Indif",
    "source": "https://commons.wikimedia.org/wiki/File:Chebakia.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "italian-pizza-margherita.jpg": {
    "title": "Pizza Margherita",
    "creator": "Shisma",
    "source": "https://commons.wikimedia.org/wiki/File:Margherita_pizza_on_plate.jpg",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0"
  },
  "italian-lasagne-alla-bolognese.jpg": {
    "title": "Lasagne alla Bolognese",
    "creator": "Sambawamba",
    "source": "https://commons.wikimedia.org/wiki/File:Lasagna_bolognese.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "italian-risotto-alla-milanese.jpg": {
    "title": "Risotto alla Milanese",
    "creator": "Number55",
    "source": "https://commons.wikimedia.org/wiki/File:Risotto_alla_Milanese.JPG",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "italian-spaghetti-alla-carbonara.jpg": {
    "title": "Spaghetti alla Carbonara",
    "creator": "Tamorlan",
    "source": "https://commons.wikimedia.org/wiki/File:Spaghetti_alla_Carbonara_(Madrid).JPG",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "italian-minestrone.jpg": {
    "title": "Minestrone",
    "creator": "Katrin Morenz from Aachen, Deutschland",
    "source": "https://commons.wikimedia.org/wiki/File:Minestrone_soup.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "italian-ossobuco-alla-milanese.jpg": {
    "title": "Ossobuco alla Milanese",
    "creator": "pier",
    "source": "https://commons.wikimedia.org/wiki/File:Ossobuco_con_risotto_alla_milanese.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "italian-tiramisu.jpg": {
    "title": "Tiramisu",
    "creator": "Anna.Massini",
    "source": "https://commons.wikimedia.org/wiki/File:Dolce_Tiramis%C3%B9_monoporzione.jpg",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0"
  },
  "italian-ribollita.jpg": {
    "title": "Ribollita",
    "creator": "Ithunn",
    "source": "https://commons.wikimedia.org/wiki/File:Ribollita_toscana.JPG",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "italian-focaccia-genovese.jpg": {
    "title": "Focaccia Genovese",
    "creator": "Alessio Sbarbaro User_talk:Yoggysot",
    "source": "https://commons.wikimedia.org/wiki/File:Focaccia_Genovese_02.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "french-quiche-lorraine.jpg": {
    "title": "Quiche Lorraine",
    "creator": "Arnaud 25",
    "source": "https://commons.wikimedia.org/wiki/File:Quiche_lorraine_04.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "french-boeuf-bourguignon.jpg": {
    "title": "Boeuf Bourguignon",
    "creator": "Asamboi",
    "source": "https://commons.wikimedia.org/wiki/File:Boeuf_Bourguignon_Paris_Beaubourg.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "french-french-onion-soup.jpg": {
    "title": "French Onion Soup",
    "creator": "WestportWiki",
    "source": "https://commons.wikimedia.org/wiki/File:French_Onion_Soup_Sainte-Foy-Tarentaise,_Rh%C3%B4ne-Alpes,_France_-_2022-02-16.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "french-croque-monsieur.jpg": {
    "title": "Croque Monsieur",
    "creator": "Ruth Hartnup",
    "source": "https://commons.wikimedia.org/wiki/File:Croque_Monsieur_and_salad_at_Paris_Bakery.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "french-gratin-dauphinois.jpg": {
    "title": "Gratin Dauphinois",
    "creator": "Ludovic Péron",
    "source": "https://commons.wikimedia.org/wiki/File:Gratin_dauphinois.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "french-madeleines.jpg": {
    "title": "Madeleines",
    "creator": "myself (Bernard Leprêtre)",
    "source": "https://commons.wikimedia.org/wiki/File:Madeleines_de_Commercy.jpg",
    "license": "CC BY-SA 2.5",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.5"
  },
  "japanese-shoyu-ramen.jpg": {
    "title": "Shoyu Ramen",
    "creator": "Guilhem Vellut",
    "source": "https://commons.wikimedia.org/wiki/File:Shoyu_Ramen.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "japanese-okonomiyaki.jpg": {
    "title": "Okonomiyaki",
    "creator": "ume-y",
    "source": "https://commons.wikimedia.org/wiki/File:Okonomiyaki_001.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "japanese-onigiri.jpg": {
    "title": "Onigiri",
    "creator": "tednmiki",
    "source": "https://commons.wikimedia.org/wiki/File:Japanese_rice_balls_(onigiri).jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "japanese-oyakodon.jpg": {
    "title": "Oyakodon",
    "creator": "Ocdp",
    "source": "https://commons.wikimedia.org/wiki/File:Oyakodon_003.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "japanese-shrimp-tempura.jpg": {
    "title": "Shrimp Tempura",
    "creator": "Daderot",
    "source": "https://commons.wikimedia.org/wiki/File:Tempura_shrimp_and_vegetables_-_Massachusetts.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "japanese-dorayaki.jpg": {
    "title": "Dorayaki",
    "creator": "Ocdp",
    "source": "https://commons.wikimedia.org/wiki/File:Dorayaki_004.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "indian-butter-chicken.jpg": {
    "title": "Butter Chicken",
    "creator": "stu_spivack",
    "source": "https://commons.wikimedia.org/wiki/File:Chicken_makhani.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "japanese-tonkatsu.jpg": {
    "title": "Tonkatsu",
    "creator": "Minseong Kim",
    "source": "https://commons.wikimedia.org/wiki/File:Tonkatsu_of_Kimukatsu.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-palak-paneer.jpg": {
    "title": "Palak Paneer",
    "creator": "Lopanayak",
    "source": "https://commons.wikimedia.org/wiki/File:Palakpaneer_Rayagada_Odisha_0009.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-masala-dosa.jpg": {
    "title": "Masala Dosa",
    "creator": "Marajozkee",
    "source": "https://commons.wikimedia.org/wiki/File:Masala_dosa_01.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-dal-tadka.jpg": {
    "title": "Dal Tadka",
    "creator": "AugustineKajur",
    "source": "https://commons.wikimedia.org/wiki/File:Dal_Tadka-Delhi.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-garlic-naan.jpg": {
    "title": "Garlic Naan",
    "creator": "Joy",
    "source": "https://commons.wikimedia.org/wiki/File:Garlic_naan_1.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "indian-aloo-gobi.jpg": {
    "title": "Aloo Gobi",
    "creator": "Paul Goyette",
    "source": "https://commons.wikimedia.org/wiki/File:Aloo_gobi.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "indian-gulab-jamun.jpg": {
    "title": "Gulab Jamun",
    "creator": "Suyash.dwivedi",
    "source": "https://commons.wikimedia.org/wiki/File:Two_Gulab_Jamun_in_a_plate_01.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-vegetable-samosas.jpg": {
    "title": "Vegetable Samosas",
    "creator": "The Marmot from USA",
    "source": "https://commons.wikimedia.org/wiki/File:Vegetable_samosas_with_Major_Grey%27s_chutney.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "lebanese-baba-ghanoush.jpg": {
    "title": "Baba Ghanoush",
    "creator": "Basel15 at English Wikipedia",
    "source": "https://commons.wikimedia.org/wiki/File:Baba_Ghanoush.jpg",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Baba_Ghanoush.jpg"
  },
  "lebanese-tabbouleh.jpg": {
    "title": "Tabbouleh",
    "creator": "cyclonebill",
    "source": "https://commons.wikimedia.org/wiki/File:Flickr_-_cyclonebill_-_Tabbouleh.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "lebanese-kibbeh-bil-sanieh.jpg": {
    "title": "Kibbeh bil Sanieh",
    "creator": "Amaiursancho5",
    "source": "https://commons.wikimedia.org/wiki/File:Kibbeh_Bil_Sanieh.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "lebanese-mujadara.jpg": {
    "title": "Mujadara",
    "creator": "Bazel",
    "source": "https://commons.wikimedia.org/wiki/File:Mujaddara.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/"
  },
  "lebanese-maamoul.jpg": {
    "title": "Maamoul",
    "creator": "روتانا",
    "source": "https://commons.wikimedia.org/wiki/File:Ma%27amoul_Filled_with_Dates_and_Nuts.jpg",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0"
  },
  "lebanese-kousa-mahshi.jpg": {
    "title": "Kousa Mahshi",
    "creator": "Bazel",
    "source": "https://commons.wikimedia.org/wiki/File:Kousa_Mahshi.jpg",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Kousa_Mahshi.jpg"
  },
  "mexican-tacos-al-pastor.jpg": {
    "title": "Tacos al Pastor",
    "creator": "City Foodsters",
    "source": "https://commons.wikimedia.org/wiki/File:(El_Flaco)_Al_Pastor_Tacos.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "mexican-mole-poblano.jpg": {
    "title": "Mole Poblano",
    "creator": "Melissa Doroquez",
    "source": "https://commons.wikimedia.org/wiki/File:Mole_Poblano.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "mexican-chiles-en-nogada.jpg": {
    "title": "Chiles en Nogada",
    "creator": "Correogsk",
    "source": "https://commons.wikimedia.org/wiki/File:Chiles_en_nogada_La_%C3%93pera_CDMX_01.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-pozole-rojo.jpg": {
    "title": "Pozole Rojo",
    "creator": "Alejandra Mendoza Santillan",
    "source": "https://commons.wikimedia.org/wiki/File:Pozole_rojo_y_cerveza.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-enchiladas-verdes.jpg": {
    "title": "Enchiladas Verdes",
    "creator": "Luis Alvaz",
    "source": "https://commons.wikimedia.org/wiki/File:Enchiladas_verdes_caseras.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-menemen.jpg": {
    "title": "Menemen",
    "creator": "E4024",
    "source": "https://commons.wikimedia.org/wiki/File:Turkish_egg_dish_Menemen.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-tamales-de-rajas.jpg": {
    "title": "Tamales de Rajas",
    "creator": "Selmma Ledry",
    "source": "https://commons.wikimedia.org/wiki/File:Tamal_de_rajas_con_queso.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-elote.jpg": {
    "title": "Elote",
    "creator": "SimpleFoodie",
    "source": "https://commons.wikimedia.org/wiki/File:Elote_recipe.jpg",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Elote_recipe.jpg"
  },
  "turkish-mercimek-corbasi.jpg": {
    "title": "Mercimek Çorbası",
    "creator": "E4024",
    "source": "https://commons.wikimedia.org/wiki/File:Mercimek_%C3%A7orbasi.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-imam-bayildi.jpg": {
    "title": "İmam Bayıldı",
    "creator": "AlexanderVanLoon",
    "source": "https://commons.wikimedia.org/wiki/File:%C4%B0mam_bay%C4%B1ld%C4%B1_AvL.JPG",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-iskender-kebab.jpg": {
    "title": "İskender Kebab",
    "creator": "Garrett Ziegler",
    "source": "https://commons.wikimedia.org/wiki/File:%C4%B0skender_Kebap.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-karniyarik.jpg": {
    "title": "Karnıyarık",
    "creator": "Maderibeyza",
    "source": "https://commons.wikimedia.org/wiki/File:Karn%C4%B1yar%C4%B1k.JPG",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/"
  },
  "turkish-lahmacun.jpg": {
    "title": "Lahmacun",
    "creator": "No machine-readable author provided. Rainer Zenz assumed (based on copyright claims).",
    "source": "https://commons.wikimedia.org/wiki/File:Lahmacun.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/"
  },
  "turkish-turkish-pide.jpg": {
    "title": "Turkish Pide",
    "creator": "Maksym Kozlenko",
    "source": "https://commons.wikimedia.org/wiki/File:2019-07-27_Turkish_pide_with_cheese_at_Istanbul_restaurant.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-turkish-manti.jpg": {
    "title": "Turkish Mantı",
    "creator": "William Neuheisel from DC, US",
    "source": "https://commons.wikimedia.org/wiki/File:Kayseri_Mant%C4%B1s%C4%B1_(6344302909).jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "italian-pesto-alla-genovese-with-pasta.jpg": {
    "title": "Pesto alla Genovese with Pasta",
    "creator": "Marco Del Torchio 95",
    "source": "https://commons.wikimedia.org/wiki/File:Pasta_al_pesto_fatto_in_casa.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "moroccan-couscous-seven-vegetables.jpg": {
    "title": "Seven-Vegetable Couscous",
    "creator": "moncif ait ahmed",
    "source": "https://commons.wikimedia.org/wiki/File:Moroccan_Couscous_with_Vegetables_and_beef.JPG",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "moroccan-bissara.jpg": {
    "title": "Bissara",
    "creator": "Ruby Josephine Smith",
    "source": "https://commons.wikimedia.org/wiki/File:Bissara_Moroccan_split_pea_and_fava_bean_soup.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "french-coq-au-vin.jpg": {
    "title": "Coq au Vin",
    "creator": "Gerda Arendt",
    "source": "https://commons.wikimedia.org/wiki/File:Coq_au_vin,_Linden.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "french-ratatouille.jpg": {
    "title": "Ratatouille",
    "creator": "Marcus Guimarães",
    "source": "https://commons.wikimedia.org/wiki/File:Ratatouille.jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "french-tarte-tatin.jpg": {
    "title": "Tarte Tatin",
    "creator": "Loslazos",
    "source": "https://commons.wikimedia.org/wiki/File:Tarte_tatin_appletart.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "japanese-miso-soup.jpg": {
    "title": "Miso Soup",
    "creator": "Ocdp",
    "source": "https://commons.wikimedia.org/wiki/File:Miso_Soup_001.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "japanese-chicken-teriyaki.jpg": {
    "title": "Chicken Teriyaki",
    "creator": "Daderot",
    "source": "https://commons.wikimedia.org/wiki/File:Chicken_teriyaki_bento_box_-_Massachusetts.jpg",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "japanese-maki-sushi-rolls.jpg": {
    "title": "Maki Sushi Rolls",
    "creator": "Tim Reckmann from Hamm, Deutschland",
    "source": "https://commons.wikimedia.org/wiki/File:Maki_Sushi_(26545027206).jpg",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "lebanese-fattoush.jpg": {
    "title": "Fattoush",
    "creator": "Arousing Appetites",
    "source": "https://commons.wikimedia.org/wiki/File:Fattoush_mixed-salad.jpg",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"
  },
  "indian-hyderabadi-biryani.jpg": {
    "title": "Hyderabadi Biryani",
    "creator": "Dheerajk88",
    "source": "https://commons.wikimedia.org/wiki/File:Chicken_Hyderabadi_Biryani.JPG",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "lebanese-shish-tawook.jpg": {
    "title": "Shish Tawook",
    "creator": "Garrett Ziegler",
    "source": "https://commons.wikimedia.org/wiki/File:Tavuk_%C5%9Ei%C5%9F.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "lebanese-hummus.jpg": {
    "title": "Hummus",
    "creator": "israel zeller ישראל זלר",
    "source": "https://commons.wikimedia.org/wiki/File:95873_jaffa_dish_of_hummus_PikiWiki_Israel.jpg",
    "license": "CC BY 2.5",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5"
  },
  "turkish-baklava.jpg": {
    "title": "Baklava",
    "creator": "Kultigin",
    "source": "https://commons.wikimedia.org/wiki/File:Baklava_-_Turkish_special,_80-ply.JPEG",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Baklava_-_Turkish_special,_80-ply.JPEG"
  },
  "mexican-chilaquiles-verdes.jpg": {
    "title": "Chilaquiles Verdes",
    "creator": "Engirare",
    "source": "https://commons.wikimedia.org/wiki/File:Chilaquiles_verdes_con_pollo.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-sopa-de-tortilla.jpg": {
    "title": "Sopa de Tortilla",
    "creator": "Elizabethcasasola",
    "source": "https://commons.wikimedia.org/wiki/File:Sopa_de_tortilla_de_la_marquesa.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "turkish-simit.jpg": {
    "title": "Simit",
    "creator": "Barbarossa~commonswiki",
    "source": "https://commons.wikimedia.org/wiki/File:Simit-2x.JPG",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/"
  },
  "french-crepes-suzette.jpg": {
    "title": "Crêpes Suzette",
    "creator": "Stu Spivack",
    "source": "https://commons.wikimedia.org/wiki/File:Cr%C3%AApe_Suzette.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "lebanese-manakish-zaatar.jpg": {
    "title": "Manakish Za'atar",
    "creator": "Elie.ghob",
    "source": "https://commons.wikimedia.org/wiki/File:Zaatar_Mankousheh.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "indian-chana-masala.jpg": {
    "title": "Chana Masala",
    "creator": "Bhavana Homecook",
    "source": "https://commons.wikimedia.org/wiki/File:Channa_Masala.jpg",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"
  },
  "mexican-arroz-rojo-mexicano.jpg": {
    "title": "Arroz Rojo Mexicano",
    "creator": "Ralf Peter Reimann",
    "source": "https://commons.wikimedia.org/wiki/File:Mexican_rice_144235.jpg",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  }
};
