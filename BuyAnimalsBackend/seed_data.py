from __future__ import annotations

import mimetypes
from datetime import datetime, timedelta, timezone
from typing import Any

from database import SAMPLE_IMAGES_DIR, DbConnection, to_db_binary, utc_now_iso

DEFAULT_LAT = 17.385044
DEFAULT_LNG = 78.486671
CONTACT_PHONE = "9100406972"

DEFAULT_LOCATION: dict[str, Any] = {
    "lat": DEFAULT_LAT,
    "lng": DEFAULT_LNG,
    "areaName": "Hyderabad Central",
}

DEFAULT_CATEGORIES: list[dict[str, str]] = [
    {"id": "All", "label": "All", "emoji": "🌿", "description": "Every animal nearby"},
    {"id": "Cows", "label": "Cows", "emoji": "🐄", "description": "Dairy & native cattle"},
    {"id": "Buffaloes", "label": "Buffaloes", "emoji": "🐃", "description": "Murrah & dairy buffaloes"},
    {"id": "Calves", "label": "Calves", "emoji": "🐮", "description": "Young dairy calves"},
    {"id": "Goats", "label": "Goats", "emoji": "🐐", "description": "Farm & dairy goats"},
    {"id": "Sheep", "label": "Sheep", "emoji": "🐑", "description": "Deccani & Suffolk sheep"},
    {"id": "Horses", "label": "Horses", "emoji": "🐎", "description": "Marwari & Arabian horses"},
    {"id": "Ponies", "label": "Ponies", "emoji": "🐴", "description": "Shetland & Welsh ponies"},
    {"id": "Donkeys", "label": "Donkeys", "emoji": "🫏", "description": "Farm & Poitou donkeys"},
    {"id": "Camels", "label": "Camels", "emoji": "🐪", "description": "Dromedary & Bactrian"},
    {"id": "Dogs", "label": "Dogs", "emoji": "🐕", "description": "Companion & guard dogs"},
    {"id": "Puppies", "label": "Puppies", "emoji": "🐶", "description": "Young puppies & adoptions"},
    {"id": "Cats", "label": "Cats", "emoji": "🐈", "description": "Persian & Siamese cats"},
    {"id": "Kittens", "label": "Kittens", "emoji": "🐱", "description": "Playful kittens"},
    {"id": "Rabbits", "label": "Rabbits", "emoji": "🐇", "description": "Lop & Angora rabbits"},
    {"id": "Hamsters", "label": "Hamsters", "emoji": "🐹", "description": "Syrian & dwarf hamsters"},
    {"id": "Guinea Pigs", "label": "Guinea Pigs", "emoji": "🐾", "description": "Abyssinian & American"},
    {"id": "Hens", "label": "Hens", "emoji": "🐓", "description": "Layer & country hens"},
    {"id": "Roosters", "label": "Roosters", "emoji": "🐔", "description": "Brahma & Aseel roosters"},
    {"id": "Ducks", "label": "Ducks", "emoji": "🦆", "description": "Peking & Indian Runner"},
    {"id": "Geese", "label": "Geese", "emoji": "🦢", "description": "Embden & Toulouse geese"},
    {"id": "Turkeys", "label": "Turkeys", "emoji": "🦃", "description": "Broad Breasted & wild"},
    {"id": "Quails", "label": "Quails", "emoji": "🐦", "description": "Japanese & California"},
    {"id": "Pigeons", "label": "Pigeons", "emoji": "🕊️", "description": "Homing & fantail pigeons"},
    {"id": "Birds", "label": "Birds", "emoji": "🦜", "description": "Budgies & aviary birds"},
    {"id": "Lovebirds", "label": "Lovebirds", "emoji": "🦜", "description": "Peach-faced & Fischer"},
    {"id": "Cockatiels", "label": "Cockatiels", "emoji": "🐤", "description": "Cockatiels & Galahs"},
    {"id": "Finches", "label": "Finches", "emoji": "🪶", "description": "Zebra & Gouldian finches"},
    {"id": "Fish", "label": "Fish", "emoji": "🐠", "description": "Goldfish, koi & pond fish"},
    {"id": "Turtles", "label": "Turtles", "emoji": "🐢", "description": "Slider & painted turtles"},
    {"id": "More", "label": "More", "emoji": "🌟", "description": "Ferrets, chinchillas & more"},
]

DUMMY_SEED_CUTOFF = datetime(2026, 12, 10, 6, 0, 0, tzinfo=timezone.utc)

# 2 realistic listings for each of the 30 categories = 60 items, each with a UNIQUE imageFile
BASE_SAMPLES: list[dict[str, Any]] = [
    # 1. Cows
    {"breedName": "Gir Dairy Cow", "category": "Cows", "price": 52000, "isFree": False, "imageFile": "gir-cow.jpg", "areaName": "Musheerabad", "latOffset": 0.0135, "lngOffset": 0.0105, "description": "Healthy 4-year-old Gir cow yielding 12L/day, gentle and vaccinated."},
    {"breedName": "Jersey Dairy Cow", "category": "Cows", "price": 45000, "isFree": False, "imageFile": "jersey-cow.jpg", "areaName": "LB Nagar", "latOffset": -0.0365, "lngOffset": 0.0275, "description": "Second-lactation Jersey cow with calm temperament and high butterfat milk."},
    # 2. Buffaloes
    {"breedName": "Murrah Milking Buffalo", "category": "Buffaloes", "price": 68000, "isFree": False, "imageFile": "buffalo.jpg", "areaName": "Patancheru", "latOffset": 0.1436, "lngOffset": -0.2241, "description": "Purebred Murrah buffalo producing 14L rich milk daily, clean health record."},
    {"breedName": "Water Dairy Buffalo", "category": "Buffaloes", "price": 62000, "isFree": False, "imageFile": "buffalo-2.jpg", "areaName": "Ghatkesar", "latOffset": 0.0662, "lngOffset": 0.1981, "description": "Strong dairy buffalo accustomed to stall feeding and green fodder."},
    # 3. Calves
    {"breedName": "Sahiwal Heifer Calf", "category": "Calves", "price": 18500, "isFree": False, "imageFile": "calf.jpg", "areaName": "Moinabad", "latOffset": -0.0685, "lngOffset": -0.2141, "description": "Healthy 7-month Sahiwal heifer calf, dewormed and active."},
    {"breedName": "Holstein Young Calf", "category": "Calves", "price": 15000, "isFree": False, "imageFile": "calf-2.jpg", "areaName": "Shamshabad", "latOffset": -0.1442, "lngOffset": -0.0568, "description": "Well-nourished 5-month dairy calf raised on mother's milk and calf starter."},
    # 4. Goats
    {"breedName": "Jamunapari Goat", "category": "Goats", "price": 12500, "isFree": False, "imageFile": "jamunapari-goat.jpg", "areaName": "Ameerpet", "latOffset": 0.0275, "lngOffset": -0.0185, "description": "Tall 18-month Jamunapari goat, vaccinated and pasture-fed."},
    {"breedName": "Osmanabadi Goat", "category": "Goats", "price": 9200, "isFree": False, "imageFile": "osmanabadi-goat.jpg", "areaName": "Attapur", "latOffset": -0.0238, "lngOffset": -0.0511, "description": "Hardy Osmanabadi goat raised on natural greens, ideal for farms."},
    # 5. Sheep
    {"breedName": "Nellore Wool Sheep", "category": "Sheep", "price": 11000, "isFree": False, "imageFile": "sheep.jpg", "areaName": "Ibrahimpatnam", "latOffset": -0.1945, "lngOffset": 0.1652, "description": "Healthy wool sheep, vaccinated and raised in open pasture."},
    {"breedName": "Suffolk Farm Sheep", "category": "Sheep", "price": 14500, "isFree": False, "imageFile": "sheep-2.jpg", "areaName": "Shadnagar", "latOffset": -0.3121, "lngOffset": -0.2814, "description": "Resilient Suffolk sheep suited for backyard or farm grazing."},
    # 6. Horses
    {"breedName": "Marwari Chestnut Horse", "category": "Horses", "price": 85000, "isFree": False, "imageFile": "horse.jpg", "areaName": "Gandipet", "latOffset": 0.0021, "lngOffset": -0.1751, "description": "Graceful 5-year-old Marwari horse with curved ears, trained for smooth riding."},
    {"breedName": "Arabian Riding Horse", "category": "Horses", "price": 95000, "isFree": False, "imageFile": "horse-2.jpg", "areaName": "Kompally", "latOffset": 0.1512, "lngOffset": 0.0014, "description": "Gentle and responsive horse accustomed to trail rides and family farms."},
    # 7. Ponies
    {"breedName": "Shetland Family Pony", "category": "Ponies", "price": 42000, "isFree": False, "imageFile": "pony.jpg", "areaName": "Jubilee Hills", "latOffset": 0.0465, "lngOffset": -0.0772, "description": "Calm miniature Shetland pony, friendly with children and easy to groom."},
    {"breedName": "Welsh Meadow Pony", "category": "Ponies", "price": 48000, "isFree": False, "imageFile": "pony-2.jpg", "areaName": "Medchal", "latOffset": 0.2442, "lngOffset": -0.0031, "description": "Healthy 3-year-old Welsh pony raised on farm paddock with clean hoof care."},
    # 8. Donkeys
    {"breedName": "Healthy Farm Donkey", "category": "Donkeys", "price": 16000, "isFree": False, "imageFile": "donkey.jpg", "areaName": "Hayathnagar", "latOffset": -0.0558, "lngOffset": 0.1142, "description": "Docile adult donkey suitable for orchard transport and farm guarding."},
    {"breedName": "Poitou Shaggy Donkey", "category": "Donkeys", "price": 19500, "isFree": False, "imageFile": "donkey-2.jpg", "areaName": "Rajendranagar", "latOffset": -0.0581, "lngOffset": -0.0815, "description": "Gentle Poitou donkey accustomed to halter leading and open grazing."},
    # 9. Camels
    {"breedName": "Bikaneri Desert Camel", "category": "Camels", "price": 95000, "isFree": False, "imageFile": "camel.jpg", "areaName": "Moinabad", "latOffset": -0.0785, "lngOffset": -0.1941, "description": "Trained 6-year-old dromedary camel suited for farm tourism and events."},
    {"breedName": "Bactrian Two-Hump Camel", "category": "Camels", "price": 105000, "isFree": False, "imageFile": "camel-2.jpg", "areaName": "Shamshiguda", "latOffset": 0.0982, "lngOffset": -0.0554, "description": "Well-trained Bactrian camel in good health, calm with handlers."},
    # 10. Dogs
    {"breedName": "Friendly Beagle Dog", "category": "Dogs", "price": 9500, "isFree": False, "imageFile": "beagle-dog.jpg", "areaName": "Madhapur", "latOffset": 0.0631, "lngOffset": -0.0952, "description": "Vaccinated 9-month tricolor Beagle, great with kids and morning walks."},
    {"breedName": "Golden Retriever (Free)", "category": "Dogs", "price": 0, "isFree": True, "imageFile": "dog-2.jpg", "areaName": "Sainikpuri", "latOffset": 0.1024, "lngOffset": 0.0621, "description": "Friendly adult Golden Retriever available for free adoption to a caring home."},
    # 11. Puppies
    {"breedName": "Golden Labrador Puppy", "category": "Puppies", "price": 0, "isFree": True, "imageFile": "labrador-puppy.jpg", "areaName": "Mehdipatnam", "latOffset": -0.0054, "lngOffset": -0.0253, "description": "Playful 3-month Labrador puppy for free adoption to a loving family."},
    {"breedName": "Fluffy Cream Puppy", "category": "Puppies", "price": 11500, "isFree": False, "imageFile": "puppy.jpg", "areaName": "Manikonda", "latOffset": 0.0171, "lngOffset": -0.1045, "description": "Healthy 10-week puppy with first vaccination dose and deworming complete."},
    # 12. Cats
    {"breedName": "White Persian Cat", "category": "Cats", "price": 6800, "isFree": False, "imageFile": "persian-cat.jpg", "areaName": "Kondapur", "latOffset": 0.0771, "lngOffset": -0.1235, "description": "Fluffy 1-year-old white Persian cat, indoor raised and litter trained."},
    {"breedName": "Blue-Point Siamese Cat (Free)", "category": "Cats", "price": 0, "isFree": True, "imageFile": "cat-2.jpg", "areaName": "Kachiguda", "latOffset": 0.0021, "lngOffset": 0.0091, "description": "Calm indoor Siamese cat available free for loving adoption."},
    # 13. Kittens
    {"breedName": "Ginger Tabby Kitten", "category": "Kittens", "price": 0, "isFree": True, "imageFile": "tabby-kitten.jpg", "areaName": "Nampally", "latOffset": 0.0062, "lngOffset": -0.0082, "description": "Adorable 10-week ginger kitten, litter-trained and playful."},
    {"breedName": "Blue-Eyed Tabby Kitten", "category": "Kittens", "price": 2500, "isFree": False, "imageFile": "kitten.jpg", "areaName": "Himayatnagar", "latOffset": 0.0172, "lngOffset": -0.0021, "description": "Sweet 8-week kitten eating wet and dry food, friendly indoors."},
    # 14. Rabbits
    {"breedName": "Holland Lop Rabbit", "category": "Rabbits", "price": 1500, "isFree": False, "imageFile": "holland-rabbit.jpg", "areaName": "Banjara Hills", "latOffset": 0.0298, "lngOffset": -0.0394, "description": "Gentle 4-month Holland Lop rabbit raised on fresh hay and greens."},
    {"breedName": "Fluffy Angora Bunny (Free)", "category": "Rabbits", "price": 0, "isFree": True, "imageFile": "rabbit-2.jpg", "areaName": "Miyapur", "latOffset": 0.1112, "lngOffset": -0.1292, "description": "Sweet Angora bunny available free to a gentle pet owner."},
    # 15. Hamsters
    {"breedName": "Golden Syrian Hamster", "category": "Hamsters", "price": 550, "isFree": False, "imageFile": "hamster.jpg", "areaName": "Begumpet", "latOffset": 0.0389, "lngOffset": -0.0129, "description": "Active golden Syrian hamster, hand-tamed and easy to care for."},
    {"breedName": "Roborovski Dwarf Hamster", "category": "Hamsters", "price": 750, "isFree": False, "imageFile": "hamster-2.jpg", "areaName": "Somajiguda", "latOffset": 0.0361, "lngOffset": -0.0285, "description": "Cute young dwarf hamster raised cleanly on seeds and veggies."},
    # 16. Guinea Pigs
    {"breedName": "Tricolor American Guinea Pig", "category": "Guinea Pigs", "price": 900, "isFree": False, "imageFile": "guinea-pig.jpg", "areaName": "Gachibowli", "latOffset": 0.0551, "lngOffset": -0.1376, "description": "Friendly short-hair guinea pig, loves fresh cucumber and grass."},
    {"breedName": "Abyssinian Rosette Guinea Pig", "category": "Guinea Pigs", "price": 1200, "isFree": False, "imageFile": "guinea-pig-2.jpg", "areaName": "Hitec City", "latOffset": 0.0598, "lngOffset": -0.1052, "description": "Healthy rosette-coated Abyssinian guinea pig, gentle for indoor homes."},
    # 17. Hens
    {"breedName": "Rhode Island Red Hen", "category": "Hens", "price": 650, "isFree": False, "imageFile": "rhode-hen.jpg", "areaName": "Malakpet", "latOffset": -0.0122, "lngOffset": 0.0124, "description": "Active laying hen raised on organic feed, lays 5-6 brown eggs weekly."},
    {"breedName": "Desi Country Hen & Chicks", "category": "Hens", "price": 950, "isFree": False, "imageFile": "desi-hen.jpg", "areaName": "Alwal", "latOffset": 0.0602, "lngOffset": 0.0152, "description": "Free-range country hen with 4 healthy chicks, sturdy local breed."},
    # 18. Roosters
    {"breedName": "Aseel Farm Rooster", "category": "Roosters", "price": 2400, "isFree": False, "imageFile": "rooster.jpg", "areaName": "Malkajgiri", "latOffset": 0.0623, "lngOffset": 0.0439, "description": "Strong 1-year-old farm rooster raised free-range on natural grains."},
    {"breedName": "Silkie Fluffy Rooster", "category": "Roosters", "price": 1800, "isFree": False, "imageFile": "rooster-2.jpg", "areaName": "Nacharam", "latOffset": 0.0445, "lngOffset": 0.0688, "description": "Docile Silkie rooster with soft plumage, active and disease-free."},
    # 19. Ducks
    {"breedName": "White Peking Duck Pair", "category": "Ducks", "price": 1300, "isFree": False, "imageFile": "peking-ducks.jpg", "areaName": "Uppal", "latOffset": 0.0211, "lngOffset": 0.0732, "description": "Healthy pond-raised Peking duck pair, great layers and foragers."},
    {"breedName": "Indian Runner Duck", "category": "Ducks", "price": 950, "isFree": False, "imageFile": "duck-2.jpg", "areaName": "Kothapet", "latOffset": -0.0155, "lngOffset": 0.0568, "description": "Upright Indian Runner duck thriving on greens and garden foraging."},
    # 20. Geese
    {"breedName": "White Embden Goose Pair", "category": "Geese", "price": 4500, "isFree": False, "imageFile": "goose.jpg", "areaName": "Vanasthalipuram", "latOffset": -0.0522, "lngOffset": 0.0812, "description": "Alert farm guard geese pair, healthy feathers and strong pasture grazers."},
    {"breedName": "Toulouse Farm Goose", "category": "Geese", "price": 2800, "isFree": False, "imageFile": "goose-2.jpg", "areaName": "Boduppal", "latOffset": 0.0298, "lngOffset": 0.0954, "description": "Healthy adult Toulouse goose raised near farm pond."},
    # 21. Turkeys
    {"breedName": "Broad Breasted Turkey", "category": "Turkeys", "price": 3200, "isFree": False, "imageFile": "turkey.jpg", "areaName": "Secunderabad", "latOffset": 0.0545, "lngOffset": 0.0115, "description": "Healthy adult farm turkey raised on natural greens and grains."},
    {"breedName": "Heritage Bronze Turkey", "category": "Turkeys", "price": 3800, "isFree": False, "imageFile": "turkey-2.jpg", "areaName": "Bowenpally", "latOffset": 0.0842, "lngOffset": -0.0081, "description": "Active bronze-feathered turkey, acclimated to backyard coops."},
    # 22. Quails
    {"breedName": "Japanese Layer Quail", "category": "Quails", "price": 450, "isFree": False, "imageFile": "quail.jpg", "areaName": "Dilsukhnagar", "latOffset": -0.0165, "lngOffset": 0.0389, "description": "Productive Japanese quail laying daily nutritious speckled eggs."},
    {"breedName": "California Crested Quail", "category": "Quails", "price": 800, "isFree": False, "imageFile": "quail-2.jpg", "areaName": "Amberpet", "latOffset": 0.0078, "lngOffset": 0.0298, "description": "Ornamental crested quail suited for home aviaries and small cages."},
    # 23. Pigeons
    {"breedName": "Homing Racing Pigeon", "category": "Pigeons", "price": 1200, "isFree": False, "imageFile": "pigeon.jpg", "areaName": "Abids", "latOffset": 0.0052, "lngOffset": -0.0112, "description": "Strong homing pigeon with clean ring and steady flight stamina."},
    {"breedName": "White Fantail Pigeon (Free)", "category": "Pigeons", "price": 0, "isFree": True, "imageFile": "pigeon-2.jpg", "areaName": "Chikkadpally", "latOffset": 0.0185, "lngOffset": 0.0102, "description": "Tame fancy fantail pigeon available free to an experienced loft owner."},
    # 24. Birds
    {"breedName": "Blue-Yellow Budgerigar Pair", "category": "Birds", "price": 1600, "isFree": False, "imageFile": "budgie-pair.jpg", "areaName": "Panjagutta", "latOffset": 0.0405, "lngOffset": -0.0361, "description": "Bonded blue-and-yellow budgerigar pair, lively chirping and bright feathers."},
    {"breedName": "Green & Yellow Budgie (Free)", "category": "Birds", "price": 0, "isFree": True, "imageFile": "bird-2.jpg", "areaName": "Tarnaka", "latOffset": 0.0428, "lngOffset": 0.0454, "description": "Friendly young green budgie for free rehoming with bird lover."},
    # 25. Lovebirds
    {"breedName": "Peach-Faced Lovebird", "category": "Lovebirds", "price": 1400, "isFree": False, "imageFile": "lovebird.jpg", "areaName": "Tolichowki", "latOffset": 0.0135, "lngOffset": -0.0722, "description": "Colorful peach-faced lovebird, healthy plumage and active."},
    {"breedName": "Fischer's Lovebird Pair", "category": "Lovebirds", "price": 2400, "isFree": False, "imageFile": "lovebird-2.jpg", "areaName": "Nallagandla", "latOffset": 0.0814, "lngOffset": -0.1751, "description": "Young aviary-raised Fischer's lovebirds eating mixed millet and greens."},
    # 26. Cockatiels
    {"breedName": "Grey & Yellow Cockatiel", "category": "Cockatiels", "price": 3200, "isFree": False, "imageFile": "cockatiel.jpg", "areaName": "Kukatpally", "latOffset": 0.1095, "lngOffset": -0.0872, "description": "Hand-tamed cockatiel that whistles tunes and steps onto fingers."},
    {"breedName": "Pink Galah Cockatoo", "category": "Cockatiels", "price": 9500, "isFree": False, "imageFile": "cockatiel-2.jpg", "areaName": "Habsiguda", "latOffset": 0.0291, "lngOffset": 0.0545, "description": "Friendly rose-breasted companion bird used to indoor aviary perches."},
    # 27. Finches
    {"breedName": "Zebra Finch Pair", "category": "Finches", "price": 750, "isFree": False, "imageFile": "finch.jpg", "areaName": "Khairatabad", "latOffset": 0.0245, "lngOffset": -0.0292, "description": "Lively zebra finch pair with neat plumage, great for home aviaries."},
    {"breedName": "Gouldian Rainbow Finch", "category": "Finches", "price": 2200, "isFree": False, "imageFile": "finch-2.jpg", "areaName": "Yousufguda", "latOffset": 0.0492, "lngOffset": -0.0485, "description": "Colorful Gouldian finch thriving on finch seed mix and cuttlebone."},
    # 28. Fish
    {"breedName": "Fantail Goldfish Trio", "category": "Fish", "price": 450, "isFree": False, "imageFile": "fish.jpg", "areaName": "Sanathnagar", "latOffset": 0.0712, "lngOffset": -0.0421, "description": "Bright orange fantail goldfish for home aquarium tanks."},
    {"breedName": "Colorful Koi Fish (Free)", "category": "Fish", "price": 0, "isFree": True, "imageFile": "fish-2.jpg", "areaName": "Charminar", "latOffset": -0.0235, "lngOffset": -0.0122, "description": "Healthy pond koi fish available free to anyone with an established pond."},
    # 29. Turtles
    {"breedName": "Red-Eared Slider Turtle", "category": "Turtles", "price": 1100, "isFree": False, "imageFile": "turtle.jpg", "areaName": "Balkampet", "latOffset": 0.0621, "lngOffset": -0.0358, "description": "Active young aquatic turtle, healthy shell and eating pellets cleanly."},
    {"breedName": "Painted Pond Turtle (Free)", "category": "Turtles", "price": 0, "isFree": True, "imageFile": "turtle-2.jpg", "areaName": "Saidabad", "latOffset": -0.0245, "lngOffset": 0.0211, "description": "Healthy painted turtle free to an owner with a large garden pond."},
    # 30. More
    {"breedName": "Friendly Domestic Ferret", "category": "More", "price": 4800, "isFree": False, "imageFile": "more-1.jpg", "areaName": "Bolarum", "latOffset": 0.1321, "lngOffset": 0.0242, "description": "Playful tame ferret raised indoors with clean cage habits."},
    {"breedName": "Silver Chinchilla (Free)", "category": "More", "price": 0, "isFree": True, "imageFile": "more-2.jpg", "areaName": "Kapra", "latOffset": 0.0992, "lngOffset": 0.0885, "description": "Soft-coated chinchilla free for adoption to a caring indoor pet home."},
]


def seed_sample_images(conn: DbConnection) -> None:
    """Load all 60 unique sample animal photos into the images table."""
    if not SAMPLE_IMAGES_DIR.exists():
        return

    now_iso = utc_now_iso()
    for img_path in SAMPLE_IMAGES_DIR.glob("*.jpg"):
        image_id = f"sample-{img_path.name}"
        exists = conn.execute(
            "SELECT 1 FROM images WHERE id = ?", (image_id,)
        ).fetchone()
        if exists:
            continue
        mime_type = mimetypes.guess_type(img_path.name)[0] or "image/jpeg"
        conn.execute(
            """
            INSERT INTO images (id, mime_type, data, is_sample, created_at)
            VALUES (?, ?, ?, 1, ?)
            """,
            (image_id, mime_type, to_db_binary(img_path.read_bytes()), now_iso),
        )


def seed_sample_animals(conn: DbConnection, force_reset: bool = False) -> None:
    seed_sample_images(conn)

    if force_reset:
        conn.execute("DELETE FROM animals")
    else:
        total_row = conn.execute("SELECT COUNT(*) AS cnt FROM animals").fetchone()
        total_count = total_row["cnt"] if total_row else 0
        distinct_row = conn.execute(
            "SELECT COUNT(DISTINCT image_url) AS cnt FROM animals WHERE id LIKE 'sample-%' AND phone = ?",
            (CONTACT_PHONE,),
        ).fetchone()
        distinct_sample_imgs = distinct_row["cnt"] if distinct_row else 0
        if total_count > 0 and distinct_sample_imgs == len(BASE_SAMPLES):
            return
        # Upgrade older sample rows (preserving user-created listings)
        conn.execute("DELETE FROM animals WHERE is_user_created = 0")

    for idx, item in enumerate(BASE_SAMPLES):
        index = idx + 1
        created_dt = DUMMY_SEED_CUTOFF - timedelta(hours=(idx + 1) * 2)
        updated_dt = created_dt + timedelta(minutes=30)

        image_id = f"sample-{item['imageFile']}"
        has_db_image = conn.execute(
            "SELECT 1 FROM images WHERE id = ?", (image_id,)
        ).fetchone()
        image_url = (
            f"/api/images/{image_id}" if has_db_image else f"/samples/{item['imageFile']}"
        )

        quantity = 2 if "pair" in item["breedName"].lower() or "twin" in item["breedName"].lower() else 1
        delivery_option = "Free Delivery" if idx % 2 == 0 else "Buyer Should Manage"

        conn.execute(
            """
            INSERT INTO animals (
                id, breed_name, category, price, is_free, phone, whatsapp,
                image_url, lat, lng, area_name, description, quantity, delivery_option,
                created_at, updated_at, is_user_created, is_reported,
                report_reason, reported_at, resolution_note, resolved_at, report_history_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '', NULL, '', NULL, '[]')
            """,
            (
                f"sample-{index}",
                item["breedName"],
                item["category"],
                item["price"],
                1 if item["isFree"] else 0,
                CONTACT_PHONE,
                CONTACT_PHONE,
                image_url,
                round(DEFAULT_LAT + item["latOffset"], 5),
                round(DEFAULT_LNG + item["lngOffset"], 5),
                item["areaName"],
                item["description"],
                quantity,
                delivery_option,
                created_dt.isoformat().replace("+00:00", "Z"),
                updated_dt.isoformat().replace("+00:00", "Z"),
            ),
        )
