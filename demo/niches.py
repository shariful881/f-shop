# ডেমো দোকানের ডাটা (প্রথম ধাপ: ৬টা নিশ)।  চালান: python3 demo/niches.py  → demo/niches.json
# ছবির ফাইলের নাম = <shop>-<NN>.jpg (পণ্য), <shop>-banner-<N>.jpg (ব্যানার)
import json, pathlib

PHOTO = ("professional e-commerce product photo, {s}, centered, soft natural studio lighting, "
         "realistic textures, sharp focus, square 1:1, no text, no logo, no watermark, no people")
BANNER = ("wide website hero banner photo, {s}, soft natural light, realistic, lots of empty space on the left "
          "for text, 16:6 aspect ratio, no text, no logo, no watermark")

def P(cat, name, price, compare, prompt, bg, variants=None):
    return dict(cat=cat, name=name, price=price, compare=compare,
                prompt=PHOTO.format(s=f"{prompt}, on {bg}"), variants=variants or [])

SIZES = ["M", "L", "XL"]

SHOPS = [
 dict(key="sutokotha", niche="পাকিস্তানি থ্রি-পিস", name="সুতোকথা", tagline="পাকিস্তানি স্টাইলের থ্রি-পিস, ঘরে বসে",
      theme="pro", colors=dict(primary="#9d174d", accent="#f59e0b"), delivery=(70, 130),
      cats=["লন থ্রি-পিস", "এমব্রয়ডারি", "পার্টি ওয়্যার", "আনস্টিচড", "রেডিমেড কুর্তি"],
      banners=["folded pastel pakistani lawn three piece suits with embroidered dupatta on a wooden table with flowers",
               "rack of colorful embroidered pakistani shalwar kameez in an elegant boutique",
               "luxury festive chiffon dupatta with gold embroidery draped on a velvet surface"],
      products=[
        P("লন থ্রি-পিস", "ফ্লোরাল প্রিন্ট লন থ্রি-পিস — গোলাপি", 2150, 2650, "flat lay of unstitched pink floral printed lawn three piece suit fabric: shirt, dupatta and trouser neatly folded", "light beige background"),
        P("লন থ্রি-পিস", "ডিজিটাল প্রিন্ট লন — আকাশি নীল", 2350, 2900, "flat lay of sky blue digital printed lawn three piece suit fabric neatly folded with matching printed dupatta", "light beige background"),
        P("লন থ্রি-পিস", "সামার লন কালেকশন — লেমন ইয়েলো", 1950, 2450, "flat lay of lemon yellow lawn three piece suit with small white floral print, folded fabric set", "light beige background"),
        P("লন থ্রি-পিস", "কটন লন থ্রি-পিস — মিন্ট গ্রিন", 2250, 2750, "flat lay of mint green cotton lawn three piece suit with delicate white embroidery on neckline", "light beige background"),
        P("এমব্রয়ডারি", "নেক এমব্রয়ডারি থ্রি-পিস — মেরুন", 3250, 3950, "flat lay of maroon three piece suit with heavy thread embroidered neckline and chiffon dupatta", "cream fabric background"),
        P("এমব্রয়ডারি", "চিকেনকারি স্টাইল — সাদা", 2950, 3600, "flat lay of white three piece suit with fine chikankari style hand embroidery, folded", "soft grey background"),
        P("এমব্রয়ডারি", "ফুল এমব্রয়ডারি লন — বটল গ্রিন", 3650, 4400, "flat lay of bottle green lawn three piece suit with full front embroidery and organza dupatta", "cream fabric background"),
        P("এমব্রয়ডারি", "স্লিভ এমব্রয়ডারি — পিচ", 2850, 3450, "flat lay of peach colored three piece suit with embroidered sleeves and border, folded neatly", "cream fabric background"),
        P("পার্টি ওয়্যার", "শিফন পার্টি থ্রি-পিস — রয়্যাল ব্লু", 4650, 5600, "royal blue chiffon party wear three piece suit with sequin and stone work, folded with sparkle details", "dark velvet background"),
        P("পার্টি ওয়্যার", "অর্গাঞ্জা ফেস্টিভ সেট — গোল্ডেন", 4950, 5950, "golden organza festive three piece suit with zari embroidery and tassels", "dark velvet background"),
        P("পার্টি ওয়্যার", "ভেলভেট শাল সেট — ব্ল্যাক", 5450, 6500, "black velvet three piece suit with gold embroidered shawl, luxurious winter party wear", "dark burgundy background"),
        P("পার্টি ওয়্যার", "জর্জেট পার্টি সেট — রোজ পিংক", 4250, 5200, "rose pink georgette party three piece suit with pearl and mirror work dupatta", "dark velvet background"),
        P("আনস্টিচড", "আনস্টিচড প্রিন্টেড সেট — অফ হোয়াইট", 1850, 2300, "unstitched off white printed fabric set with blue paisley print, rolled and folded fabric pieces", "light wooden surface"),
        P("আনস্টিচড", "আনস্টিচড কটন সেট — অরেঞ্জ", 1750, 2200, "unstitched orange cotton three piece fabric set with block print border", "light wooden surface"),
        P("আনস্টিচড", "আনস্টিচড জ্যাকার্ড — লাইলাক", 2450, 2950, "unstitched lilac jacquard woven fabric three piece set with self pattern", "light wooden surface"),
        P("আনস্টিচড", "আনস্টিচড খাদি সেট — ব্রাউন", 2650, 3200, "unstitched brown khaddar winter fabric three piece set with printed shawl", "light wooden surface"),
        P("রেডিমেড কুর্তি", "রেডিমেড এমব্রয়ডারি কুর্তি — নেভি", 1450, 1850, "navy blue embroidered ladies kurti on a wooden hanger", "plain white wall background", SIZES),
        P("রেডিমেড কুর্তি", "রেডিমেড লন কুর্তি — টিল", 1250, 1600, "teal printed lawn ladies kurti with lace detailing on a wooden hanger", "plain white wall background", SIZES),
        P("রেডিমেড কুর্তি", "রেডিমেড টু-পিস — বেবি পিংক", 1950, 2400, "baby pink stitched two piece kurti with matching trouser on a wooden hanger", "plain white wall background", SIZES),
        P("রেডিমেড কুর্তি", "রেডিমেড এ-লাইন কুর্তি — মাস্টার্ড", 1350, 1700, "mustard yellow A-line ladies kurti with mirror work on a wooden hanger", "plain white wall background", SIZES),
      ]),
 dict(key="tokmaya", niche="স্কিনকেয়ার", name="ত্বকমায়া", tagline="কোরিয়ান রুটিনের স্কিনকেয়ার, বাংলাদেশের আবহাওয়ায়",
      theme="minimal", colors=dict(primary="#0f766e", accent="#f472b6"), delivery=(60, 120),
      cats=["সানস্ক্রিন", "সিরাম", "ক্লেনজার", "ময়েশ্চারাইজার", "চুলের যত্ন"],
      banners=["minimal skincare bottles and jars arranged on pastel pink stone podiums with soft shadows",
               "dewy glass serum dropper bottles with water droplets and green leaves",
               "flat lay of a korean style skincare routine set with towels and flowers"],
      products=[
        P("সানস্ক্রিন", "ওয়াটারি সান জেল SPF50+ — ৫০ml", 1150, 1450, "white unbranded sunscreen tube with mint cap", "pastel mint background with soft shadow"),
        P("সানস্ক্রিন", "অয়েল কন্ট্রোল সানস্ক্রিন — ৫০ml", 1250, 1600, "matte white unbranded sunscreen squeeze tube with light blue accents", "pastel blue background"),
        P("সানস্ক্রিন", "টোন-আপ সান ক্রিম — ৪০ml", 990, 1250, "pink unbranded tone up sun cream tube", "pastel pink background"),
        P("সানস্ক্রিন", "সান স্টিক — ২০g", 1350, 1700, "unbranded white sunscreen stick with cap removed", "pastel peach background"),
        P("সিরাম", "ভিটামিন সি ব্রাইটেনিং সিরাম — ৩০ml", 1450, 1850, "amber glass dropper serum bottle with orange slices beside it", "soft cream background"),
        P("সিরাম", "নিয়াসিনামাইড ১০% সিরাম — ৩০ml", 1250, 1600, "clear glass dropper serum bottle with white label area, minimal", "light grey background"),
        P("সিরাম", "হায়ালুরোনিক ময়েশ্চার সিরাম — ৫০ml", 1350, 1700, "blue tinted glass dropper bottle with water droplets", "light blue background"),
        P("সিরাম", "সেন্টেলা কাম সিরাম — ৩০ml", 1150, 1450, "green glass dropper bottle with centella leaves around it", "soft green background"),
        P("ক্লেনজার", "লো পিএইচ জেল ক্লেনজার — ১৫০ml", 850, 1100, "unbranded clear gel face cleanser tube", "white marble background"),
        P("ক্লেনজার", "রাইস ফোম ক্লেনজার — ১২০ml", 750, 950, "white foam cleanser tube with a small bowl of rice grains", "beige linen background"),
        P("ক্লেনজার", "ক্লেনজিং অয়েল — ২০০ml", 1450, 1800, "pump bottle of golden cleansing oil, unbranded", "white marble background"),
        P("ক্লেনজার", "মাইসেলার ওয়াটার — ৩০০ml", 950, 1200, "clear plastic bottle of micellar water with cotton pads", "white marble background"),
        P("ময়েশ্চারাইজার", "সেরামাইড ব্যারিয়ার ক্রিম — ৫০ml", 1550, 1950, "white cream jar with lid open showing thick cream texture", "soft beige background"),
        P("ময়েশ্চারাইজার", "অয়েল-ফ্রি জেল ময়েশ্চারাইজার — ৭০ml", 1150, 1450, "clear jar of light blue gel moisturizer", "pastel blue background"),
        P("ময়েশ্চারাইজার", "স্নেইল রিপেয়ার ক্রিম — ৫০g", 1650, 2050, "minimal white cream jar with a cream swatch beside it", "light grey background"),
        P("ময়েশ্চারাইজার", "লিপ স্লিপিং মাস্ক — ২০g", 650, 850, "small pink lip balm jar with a tiny spatula and berries", "pastel pink background"),
        P("চুলের যত্ন", "রোজমেরি হেয়ার অয়েল — ১০০ml", 650, 850, "amber glass bottle of hair oil with fresh rosemary sprigs", "light wooden surface"),
        P("চুলের যত্ন", "অ্যান্টি হেয়ার ফল শ্যাম্পু — ৩০০ml", 850, 1050, "unbranded white shampoo bottle with green leaves", "white marble background"),
        P("চুলের যত্ন", "হেয়ার মাস্ক — ২০০ml", 950, 1200, "tub of creamy hair mask with lid open", "beige background"),
        P("চুলের যত্ন", "কম্বো: ক্লেনজার + সিরাম + সানস্ক্রিন", 2950, 3700, "set of three minimal unbranded skincare products: cleanser tube, dropper serum, sunscreen tube arranged together", "pastel pink background with podium"),
      ]),
 dict(key="khatibari", niche="মধু-ঘি-খেজুর", name="খাঁটিবাড়ি", tagline="মধু, ঘি, খেজুর — সরাসরি উৎস থেকে",
      theme="classic", colors=dict(primary="#b45309", accent="#166534"), delivery=(80, 150),
      cats=["মধু", "ঘি ও তেল", "খেজুর", "বাদাম ও ড্রাই ফ্রুট", "স্বাস্থ্যকর খাবার"],
      banners=["glass jars of golden honey with honeycomb and wooden dipper on a rustic table",
               "bowls of premium dates, almonds, cashews and honey on a dark wooden table",
               "jar of pure ghee with mustard flowers field in soft background"],
      products=[
        P("মধু", "সুন্দরবনের খলিশা ফুলের মধু — ১ কেজি", 1350, 1650, "glass jar of light golden honey with honeycomb piece and wooden dipper", "rustic wooden table"),
        P("মধু", "সরিষা ফুলের মধু — ১ কেজি", 690, 850, "glass jar of creamy crystallized pale honey with yellow mustard flowers", "rustic wooden table"),
        P("মধু", "লিচু ফুলের মধু — ১ কেজি", 750, 950, "glass jar of amber honey with fresh lychee fruits beside it", "rustic wooden table"),
        P("মধু", "কালোজিরা ফুলের মধু — ৫০০g", 650, 800, "glass jar of dark honey with a small bowl of black seeds", "rustic wooden table"),
        P("ঘি ও তেল", "গাওয়া ঘি — ১ কেজি", 1650, 1950, "glass jar of grainy golden ghee with a wooden spoon", "dark wooden background"),
        P("ঘি ও তেল", "গাওয়া ঘি — ৫০০g", 850, 1000, "small glass jar of golden ghee, lid beside it", "dark wooden background"),
        P("ঘি ও তেল", "ঘানি ভাঙা সরিষার তেল — ২ লিটার", 650, 780, "plastic bottle of golden mustard oil with mustard seeds in a bowl", "rustic wooden table"),
        P("ঘি ও তেল", "ভার্জিন নারিকেল তেল — ৫০০ml", 750, 900, "glass bottle of clear coconut oil with half coconut", "rustic wooden table"),
        P("খেজুর", "আজওয়া খেজুর — ১ কেজি", 1650, 1900, "premium dark ajwa dates in a wooden bowl", "dark wooden table"),
        P("খেজুর", "মেডজুল খেজুর (জাম্বো) — ১ কেজি", 1950, 2300, "large juicy medjool dates in a brass bowl", "dark wooden table"),
        P("খেজুর", "সুক্কারি খেজুর — ১ কেজি", 1150, 1350, "soft golden sukkari dates in a basket", "dark wooden table"),
        P("খেজুর", "মাবরুম খেজুর — ৫০০g", 950, 1150, "long brown mabroom dates arranged in a box", "dark wooden table"),
        P("বাদাম ও ড্রাই ফ্রুট", "হানি নাট (মধুতে বাদাম) — ৫০০g", 990, 1250, "glass jar filled with mixed nuts, dates and raisins soaked in honey", "rustic wooden table"),
        P("বাদাম ও ড্রাই ফ্রুট", "কাঠবাদাম (আমন্ড) — ৫০০g", 650, 780, "bowl of raw almonds with some scattered", "linen cloth on wooden table"),
        P("বাদাম ও ড্রাই ফ্রুট", "কাজুবাদাম (W320) — ৫০০g", 750, 900, "bowl of whole white cashew nuts", "linen cloth on wooden table"),
        P("বাদাম ও ড্রাই ফ্রুট", "মিক্সড ড্রাই ফ্রুট — ৫০০g", 890, 1100, "wooden bowl of mixed dry fruits: apricots, figs, raisins, cranberries, pistachios", "linen cloth on wooden table"),
        P("স্বাস্থ্যকর খাবার", "চিয়া সিড — ৫০০g", 450, 560, "bowl of chia seeds with a wooden scoop", "white marble"),
        P("স্বাস্থ্যকর খাবার", "কালোজিরা — ২৫০g", 180, 230, "small clay bowl of black cumin seeds", "rustic wooden table"),
        P("স্বাস্থ্যকর খাবার", "খেজুরের গুড় (পাটালি) — ১ কেজি", 450, 550, "round blocks of brown date palm jaggery patali on banana leaf", "rustic wooden table"),
        P("স্বাস্থ্যকর খাবার", "শীতের কম্বো: মধু + ঘি + খেজুর", 3450, 4100, "gift set of honey jar, ghee jar and dates box arranged together with jute ribbon", "rustic wooden table"),
      ]),
 dict(key="gadgetpara", niche="গ্যাজেট ও এক্সেসরিজ", name="গ্যাজেটপাড়া", tagline="বাজেটের গ্যাজেট, ৭ দিনের রিপ্লেসমেন্ট",
      theme="bold", colors=dict(primary="#1d4ed8", accent="#f97316"), delivery=(70, 130),
      cats=["ইয়ারবাড", "স্মার্টওয়াচ", "নেকব্যান্ড ও হেডফোন", "পাওয়ার ব্যাংক ও চার্জার", "মোবাইল এক্সেসরিজ"],
      banners=["wireless earbuds with charging case and smartwatch on a dark desk with blue neon light",
               "modern smartwatch on wrist-less stand with glowing screen, dark tech background",
               "flat lay of phone accessories: power bank, cables, charger, earbuds on dark surface"],
      products=[
        P("ইয়ারবাড", "TWS ইয়ারবাড ENC — ব্ল্যাক", 1450, 1950, "unbranded black true wireless earbuds with open charging case", "dark gradient background"),
        P("ইয়ারবাড", "TWS ইয়ারবাড ANC প্রো — হোয়াইট", 2950, 3800, "unbranded white noise cancelling earbuds with glossy charging case", "light grey gradient background"),
        P("ইয়ারবাড", "গেমিং ইয়ারবাড লো ল্যাটেন্সি", 1850, 2450, "unbranded black gaming earbuds with RGB light charging case", "dark background with blue light"),
        P("ইয়ারবাড", "মিনি ইয়ারবাড — পিংক", 1250, 1650, "small pink unbranded wireless earbuds with case", "pastel background"),
        P("স্মার্টওয়াচ", "কলিং স্মার্টওয়াচ ১.৯৬\" — ব্ল্যাক", 2450, 3200, "unbranded square black smartwatch with bright display showing watch face", "dark gradient background"),
        P("স্মার্টওয়াচ", "স্মার্টওয়াচ রাউন্ড AMOLED — সিলভার", 3650, 4500, "unbranded round silver smartwatch with metal strap", "light grey background"),
        P("স্মার্টওয়াচ", "লেডিস স্মার্টওয়াচ — রোজ গোল্ড", 2850, 3600, "unbranded rose gold slim smartwatch with mesh strap", "pastel pink background"),
        P("স্মার্টওয়াচ", "ফিটনেস ব্যান্ড — ব্ল্যাক", 1350, 1750, "unbranded black fitness tracker band with heart rate display", "dark background"),
        P("নেকব্যান্ড ও হেডফোন", "ওয়্যারলেস নেকব্যান্ড ৪০ ঘণ্টা", 1050, 1400, "unbranded black wireless neckband earphones coiled", "dark gradient background"),
        P("নেকব্যান্ড ও হেডফোন", "ওভার-ইয়ার ব্লুটুথ হেডফোন", 2650, 3400, "unbranded matte black over-ear bluetooth headphones", "dark gradient background"),
        P("নেকব্যান্ড ও হেডফোন", "গেমিং হেডসেট RGB", 2250, 2900, "unbranded gaming headset with microphone and RGB lights", "dark background with purple light"),
        P("নেকব্যান্ড ও হেডফোন", "ব্লুটুথ স্পিকার মিনি", 1450, 1900, "small round unbranded bluetooth speaker with fabric cover", "dark gradient background"),
        P("পাওয়ার ব্যাংক ও চার্জার", "পাওয়ার ব্যাংক ২০০০০mAh ২২.৫W", 2150, 2700, "unbranded slim black power bank with digital display", "dark gradient background"),
        P("পাওয়ার ব্যাংক ও চার্জার", "পাওয়ার ব্যাংক ১০০০০mAh ম্যাগনেটিক", 1850, 2400, "unbranded white magnetic wireless power bank", "light grey background"),
        P("পাওয়ার ব্যাংক ও চার্জার", "৩৩W ফাস্ট চার্জার + টাইপ-সি কেবল", 950, 1250, "unbranded white wall charger with coiled usb type c cable", "light grey background"),
        P("পাওয়ার ব্যাংক ও চার্জার", "কার চার্জার ডুয়াল পোর্ট", 550, 750, "unbranded black dual usb car charger", "dark background"),
        P("মোবাইল এক্সেসরিজ", "ব্রেইডেড টাইপ-সি কেবল ১.৫ মিটার", 350, 480, "coiled unbranded braided usb type c cable", "dark gradient background"),
        P("মোবাইল এক্সেসরিজ", "মোবাইল স্ট্যান্ড অ্যালুমিনিয়াম", 650, 850, "unbranded aluminium foldable phone stand", "light grey background"),
        P("মোবাইল এক্সেসরিজ", "সেলফি স্টিক ট্রাইপড ব্লুটুথ", 950, 1250, "unbranded black selfie stick tripod with bluetooth remote", "light grey background"),
        P("মোবাইল এক্সেসরিজ", "রিং লাইট ১০ ইঞ্চি স্ট্যান্ডসহ", 1450, 1850, "10 inch LED ring light with phone holder on tripod stand", "dark background"),
      ]),
 dict(key="rannaghor", niche="কিচেন গ্যাজেট", name="রান্নাঘর প্লাস", tagline="রান্না সহজ করার জিনিস, এক জায়গায়",
      theme="pro", colors=dict(primary="#15803d", accent="#ea580c"), delivery=(70, 130),
      cats=["কাটাকাটি", "রান্নার সরঞ্জাম", "স্টোরেজ ও অর্গানাইজার", "ইলেকট্রিক", "পরিষ্কার"],
      banners=["bright modern kitchen counter with neatly arranged kitchen gadgets and fresh vegetables",
               "vegetable chopper with colorful chopped vegetables on a white kitchen counter",
               "organized kitchen shelves with clear storage containers and spice jars"],
      products=[
        P("কাটাকাটি", "১৪-ইন-১ ভেজিটেবল কাটার", 950, 1250, "14 in 1 vegetable slicer chopper with multiple blades and container, with sliced cucumber", "white kitchen counter"),
        P("কাটাকাটি", "পুশ চপার (পেঁয়াজ-রসুন)", 550, 750, "manual push down vegetable chopper with chopped onion inside", "white kitchen counter"),
        P("কাটাকাটি", "পুল কর্ড মিনি চপার ৫০০ml", 450, 650, "pull cord mini food chopper with chopped garlic and chili", "white kitchen counter"),
        P("কাটাকাটি", "স্টেইনলেস নাইফ সেট ৬ পিস", 1250, 1650, "6 piece stainless steel kitchen knife set in a block stand", "white kitchen counter"),
        P("রান্নার সরঞ্জাম", "সিলিকন স্প্যাচুলা সেট ১২ পিস", 890, 1150, "set of 12 silicone kitchen utensils with wooden handles in holder", "light wooden counter"),
        P("রান্নার সরঞ্জাম", "অয়েল স্প্রেয়ার বোতল", 350, 480, "glass oil sprayer bottle with olive oil", "light wooden counter"),
        P("রান্নার সরঞ্জাম", "নন-স্টিক ফ্রাই প্যান ২৬cm", 1450, 1850, "black non stick frying pan with granite coating", "light wooden counter"),
        P("রান্নার সরঞ্জাম", "ডিজিটাল কিচেন স্কেল ১০ কেজি", 650, 850, "white digital kitchen weighing scale with fruits on it", "white kitchen counter"),
        P("স্টোরেজ ও অর্গানাইজার", "এয়ারটাইট কন্টেইনার সেট ৬ পিস", 1150, 1500, "set of 6 clear airtight food storage containers filled with rice, lentils, pasta", "white kitchen counter"),
        P("স্টোরেজ ও অর্গানাইজার", "রোটেটিং স্পাইস র‍্যাক ১৬ জার", 1650, 2100, "rotating spice rack with 16 glass jars of colorful spices", "white kitchen counter"),
        P("স্টোরেজ ও অর্গানাইজার", "সিঙ্ক অর্গানাইজার ডিশ র‍্যাক", 1350, 1750, "over the sink dish drying rack with plates and cups", "modern kitchen"),
        P("স্টোরেজ ও অর্গানাইজার", "ফ্রিজ অর্গানাইজার বক্স ৪ পিস", 850, 1100, "clear refrigerator organizer bins with fruits and vegetables", "white background"),
        P("ইলেকট্রিক", "ইলেকট্রিক কেটলি ১.৮ লিটার", 1150, 1450, "stainless steel electric kettle", "white kitchen counter"),
        P("ইলেকট্রিক", "হ্যান্ড ব্লেন্ডার ৩-ইন-১", 1850, 2400, "3 in 1 hand blender set with whisk and chopper attachments", "white kitchen counter"),
        P("ইলেকট্রিক", "ইলেকট্রিক এগ বিটার", 750, 990, "handheld electric egg beater mixer with bowl of whipped cream", "white kitchen counter"),
        P("ইলেকট্রিক", "পোর্টেবল জুস ব্লেন্ডার USB", 990, 1350, "portable usb juice blender bottle with fresh orange juice and fruits", "white kitchen counter"),
        P("পরিষ্কার", "মাইক্রোফাইবার কিচেন টাওয়েল ১০ পিস", 450, 600, "stack of colorful microfiber kitchen towels", "white background"),
        P("পরিষ্কার", "সোপ ডিসপেনসার স্পঞ্জ হোল্ডারসহ", 450, 620, "kitchen soap dispenser pump with sponge holder", "white kitchen counter"),
        P("পরিষ্কার", "সিলিকন ডিশ ওয়াশিং গ্লাভস", 250, 350, "pair of silicone dish washing gloves with scrubber bristles", "white background"),
        P("পরিষ্কার", "কিচেন কম্বো: কাটার + স্প্রেয়ার + কন্টেইনার", 2250, 2900, "kitchen gadget bundle: vegetable chopper, oil sprayer and storage containers arranged together", "white kitchen counter"),
      ]),
 dict(key="chhottosona", niche="বাচ্চার পণ্য", name="ছোট্টসোনা", tagline="নিরাপদ আর আরামের শিশু পণ্য",
      theme="pro", colors=dict(primary="#2563eb", accent="#f9a8d4"), delivery=(70, 130),
      cats=["খাওয়ানো", "বাচ্চার পোশাক", "খেলনা", "বাচ্চা বহন", "গোসল ও যত্ন"],
      banners=["soft pastel nursery with baby toys, folded baby clothes and a teddy bear",
               "baby feeding set: bottles, silicone bib, spoon and bowl in pastel colors",
               "colorful wooden educational baby toys on a soft rug"],
      products=[
        P("খাওয়ানো", "অ্যান্টি-কলিক ফিডার ২৬০ml", 750, 950, "anti colic baby feeding bottle with soft nipple, unbranded", "pastel blue background"),
        P("খাওয়ানো", "স্পুন ফিডার ১৮০ml", 490, 650, "silicone squeeze spoon feeder bottle for babies", "pastel background"),
        P("খাওয়ানো", "সিলিকন ফিডিং সেট (বাটি, চামচ, বিব)", 1150, 1450, "pastel silicone baby feeding set: suction bowl, spoon, bib", "light wooden table"),
        P("খাওয়ানো", "বেবি ফিডিং চেয়ার", 2450, 2950, "white and grey baby high chair with tray", "bright nursery room"),
        P("বাচ্চার পোশাক", "নিউবর্ন কটন রমপার সেট ৩ পিস", 990, 1300, "three soft cotton newborn rompers folded in pastel colors", "white bed sheet"),
        P("বাচ্চার পোশাক", "বেবি ওয়ার্ম জ্যাকেট (শীত)", 1250, 1600, "cute baby hooded winter jacket with bear ears", "white background"),
        P("বাচ্চার পোশাক", "বেবি ক্যাপ-মোজা-গ্লাভস সেট", 450, 600, "baby knitted cap, socks and mittens set in pastel", "white background"),
        P("বাচ্চার পোশাক", "মসলিন ওয়্যাপ কাঁথা ২ পিস", 850, 1100, "two folded soft muslin baby swaddle wraps with tiny prints", "light wooden surface"),
        P("খেলনা", "কাঠের শেপ সর্টার খেলনা", 650, 850, "wooden shape sorter educational toy with colorful blocks", "soft rug"),
        P("খেলনা", "মিউজিক্যাল রেটল সেট ৬ পিস", 550, 750, "set of colorful baby rattles and teethers", "pastel background"),
        P("খেলনা", "সফট টেডি বিয়ার ২৪ ইঞ্চি", 990, 1300, "soft cream colored teddy bear sitting", "pastel background"),
        P("খেলনা", "বেবি প্লে জিম ম্যাট", 2250, 2900, "baby activity play gym mat with hanging toys", "bright nursery floor"),
        P("বাচ্চা বহন", "বেবি ক্যারিয়ার ৬-ইন-১", 1650, 2100, "grey ergonomic baby carrier with padded straps, unbranded", "white background"),
        P("বাচ্চা বহন", "ডায়াপার ব্যাগ ব্যাকপ্যাক", 1450, 1850, "grey multifunction diaper bag backpack with bottle pockets", "white background"),
        P("বাচ্চা বহন", "ফোল্ডিং বেবি স্ট্রলার", 6950, 8200, "lightweight foldable baby stroller in grey", "bright park background blurred"),
        P("বাচ্চা বহন", "বেবি ওয়াকার মিউজিক্যাল", 2650, 3300, "colorful musical baby walker with toy tray", "bright room"),
        P("গোসল ও যত্ন", "বেবি বাথ টাব ফোল্ডিং", 1350, 1700, "foldable pastel blue baby bathtub", "white bathroom"),
        P("গোসল ও যত্ন", "হুডেড বেবি টাওয়েল", 550, 750, "soft white hooded baby towel with bear ears folded", "white background"),
        P("গোসল ও যত্ন", "বেবি নেইল কাটার সেট", 350, 480, "baby grooming kit with nail clipper, brush and comb in pastel case", "white background"),
        P("গোসল ও যত্ন", "মশারি ফোল্ডিং বেবি বেড", 1250, 1600, "foldable baby bed with mosquito net canopy", "bright nursery room"),
      ]),
]


# দোকানের "আমাদের সম্পর্কে" লেখা আর প্রতিটা পণ্যের বিবরণের সাধারণ পয়েন্ট
ABOUT = {
 "sutokotha": ("সুতোকথা — পাকিস্তানি স্টাইলের লন, এমব্রয়ডারি আর পার্টি থ্রি-পিসের অনলাইন দোকান। প্রতিটা পিস হাতে দেখে বাছাই করে পাঠানো হয়।",
               ["নরম, আরামদায়ক কাপড় — গরমে পরার উপযোগী", "রং পাকা, ধোয়ার পরও উজ্জ্বল থাকে", "জামা, ওড়না আর সালোয়ারের কাপড় একসাথে (রেডিমেড ছাড়া)", "ছবির সাথে রং সামান্য আলাদা হতে পারে (আলো আর স্ক্রিনের কারণে)"]),
 "tokmaya": ("ত্বকমায়া — কোরিয়ান রুটিনের স্কিনকেয়ার আর চুলের যত্নের পণ্য। বাংলাদেশের গরম আর আর্দ্র আবহাওয়ার কথা ভেবে বাছাই করা।",
             ["হালকা টেক্সচার, ত্বকে তেলতেলে ভাব রাখে না", "সব ধরনের ত্বকে ব্যবহার করা যায়", "প্রথমবার ব্যবহারের আগে হাতের কব্জিতে প্যাচ টেস্ট করে নিন", "সিলড প্যাকেটে পাঠানো হয়"]),
 "khatibari": ("খাঁটিবাড়ি — মধু, ঘি, খেজুর, বাদাম আর স্বাস্থ্যকর খাবার, সরাসরি উৎস থেকে সংগ্রহ করা। ভেজালমুক্ত খাবার ঘরে পৌঁছে দেওয়াই আমাদের কাজ।",
               ["সরাসরি চাষি ও সংগ্রহকারীর কাছ থেকে নেওয়া", "ফুড-গ্রেড বোতল/প্যাকেটে ভালোভাবে প্যাক করা", "শীতে মধু জমে যাওয়া স্বাভাবিক — হালকা গরম পানিতে রাখলে গলে যায়", "ঠান্ডা ও শুকনো জায়গায় রাখুন"]),
 "gadgetpara": ("গ্যাজেটপাড়া — বাজেটের মধ্যে ইয়ারবাড, স্মার্টওয়াচ, পাওয়ার ব্যাংক আর মোবাইল এক্সেসরিজ। প্রতিটা পণ্য পাঠানোর আগে চালু করে পরীক্ষা করা হয়।",
                ["পাঠানোর আগে চালু করে পরীক্ষা করা", "৭ দিনের রিপ্লেসমেন্ট সুবিধা (ফিজিক্যাল ক্ষতি ছাড়া)", "সব অ্যান্ড্রয়েড ও আইফোনে চলে", "বক্সের সাথে চার্জিং কেবল দেওয়া থাকে"]),
 "rannaghor": ("রান্নাঘর প্লাস — রান্না আর ঘর গোছানো সহজ করার কিচেন গ্যাজেট, অর্গানাইজার আর সরঞ্জাম। দরকারি জিনিস, সাশ্রয়ী দামে।",
               ["মজবুত ও ফুড-সেফ ম্যাটেরিয়াল", "সহজে ধোয়া ও পরিষ্কার করা যায়", "প্রতিদিনের রান্নায় সময় বাঁচায়", "ডেলিভারির সময় পণ্য দেখে নিন"]),
 "chhottosona": ("ছোট্টসোনা — নবজাতক থেকে ছোট বাচ্চাদের জন্য নিরাপদ আর আরামের পণ্য: খাওয়ানো, পোশাক, খেলনা, গোসল আর বহনের জিনিস।",
                 ["বাচ্চার জন্য নিরাপদ, BPA-মুক্ত ম্যাটেরিয়াল", "নরম ও আরামদায়ক, ত্বকে জ্বালা করে না", "ব্যবহারের আগে ভালোভাবে ধুয়ে নিন", "ছোট অংশ থাকলে বড়দের নজরে ব্যবহার করুন"]),
}
for s in SHOPS:
    s["about"], s["bullets"] = ABOUT[s["key"]]

for s in SHOPS:
    s["banner_prompts"] = [BANNER.format(s=b) for b in s.pop("banners")]

# আসল-ছবির মতো ডেমো (৩০ নভেম্বর ২০২৬): ChatGPT-তে বানানো ছবি, SEO নামের ফাইল, পণ্যের বিবরণ/বৈশিষ্ট্য — demo/seo/<key>.json
# পণ্যের slug = ছবির ফাইলের নাম (ইংরেজি, SEO); আগের <key>-NN slug "old_slug" হিসেবে থাকে (পুরনো দোকান আর ছবির লিংক মেলাতে)
for s in SHOPS:
    seo = json.loads(pathlib.Path(__file__).with_name("seo").joinpath(s["key"] + ".json").read_text())
    assert len(seo["products"]) == len(s["products"]), s["key"]
    s["seo_title"], s["seo_description"] = seo["seo_title"], seo["seo_description"]
    s["banners"] = seo["banners"]
    for i, (p, (slug, desc, features)) in enumerate(zip(s["products"], seo["products"])):
        p.update(slug=slug, old_slug=f"{s['key']}-{i + 1:02d}", desc=desc, features=features)
slugs = [p["slug"] for s in SHOPS for p in s["products"]]
assert len(slugs) == len(set(slugs)), "slug দুইবার"

out = pathlib.Path(__file__).with_name("niches.json")
out.write_text(json.dumps(SHOPS, ensure_ascii=False, indent=1))
# অ্যাপের ভেতরের কপি (প্রম্পট ছাড়া)
slim = [{**{k: v for k, v in s.items() if k != "banner_prompts"},
         "products": [{k: v for k, v in p.items() if k != "prompt"} for p in s["products"]]} for s in SHOPS]
app = pathlib.Path(__file__).parent.parent / "src/shop/data/niches.json"
app.write_text(json.dumps(slim, ensure_ascii=False))
# পুরনো ছবির নাম → নতুন SEO নাম (আগের দোকানে "demo/<key>-NN.jpg" বসানো আছে)
alias = {}
for s in SHOPS:
    for p in s["products"]: alias[p["old_slug"]] = p["slug"]
    for i, b in enumerate(s["banners"]): alias[f"{s['key']}-banner-{i + 1}"] = b["file"]
(pathlib.Path(__file__).parent.parent / "src/shop/data/demo-alias.json").write_text(json.dumps(alias, ensure_ascii=False))
print(len(SHOPS), "shops,", sum(len(s["products"]) for s in SHOPS), "products")
