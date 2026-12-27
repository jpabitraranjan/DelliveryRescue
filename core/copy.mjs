const lines = {
  CUSTOMER_NOT_REACHABLE: [
    "We couldn’t reach you for your {brand} delivery. When should we try again?",
    "Aapki {brand} delivery ke liye contact nahi ho paaya. Kab dobara aayein?",
    "आपकी {brand} डिलीवरी के लिए संपर्क नहीं हो पाया। दोबारा कब आएँ?",
    "உங்கள் {brand} டெலிவரிக்குத் தொடர்பு கொள்ள முடியவில்லை. மீண்டும் எப்போது வரலாம்?",
  ],
  FUTURE_DELIVERY_REQUESTED: [
    "You asked for a later {brand} delivery. Which day and time slot works?",
    "{brand} ki delivery ke liye kaunsa din aur time theek hai?",
    "{brand} की डिलीवरी के लिए कौन सा दिन और समय ठीक रहेगा?",
    "{brand} டெலிவரிக்கு எந்த நாள், நேரம் வசதியாக இருக்கும்?",
  ],
  ADDRESS_ISSUE: [
    "We couldn’t find your {brand} delivery address. Please share your house number, street, landmark and six-digit PIN.",
    "{brand} delivery ka address nahi mila. House number, gali, landmark aur 6 digit PIN batayein.",
    "{brand} का पता नहीं मिला। मकान नंबर, गली, पास की निशानी और छह अंकों का पिन भेजें।",
    "{brand} முகவரி கிடைக்கவில்லை. வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம், ஆறு இலக்க அஞ்சல் குறியீடு அனுப்பவும்.",
  ],
  CUSTOMER_REFUSED: [
    "Your {brand} parcel was marked refused. Would you like another attempt or should we return it?",
    "{brand} parcel ke liye dobara aayein ya return karein?",
    "{brand} का पार्सल दोबारा लाएँ या वापस भेजें?",
    "{brand} பார்சலை மீண்டும் கொண்டு வரவா அல்லது திருப்பி அனுப்பவா?",
  ],
  COD_NOT_READY: [
    "Your {brand} cash payment was pending. Would you like a payment link or another delivery slot?",
    "{brand} ki payment ke liye online link chahiye ya doosra delivery slot?",
    "{brand} के लिए ऑनलाइन भुगतान लिंक चाहिए या दूसरी डिलीवरी तारीख?",
    "{brand} ஆர்டருக்கு பணம் செலுத்த இணைப்பு வேண்டுமா அல்லது வேறு நாளில் வரலாமா?",
  ],
  slot: [
    "Which day and slot works for you? Choose morning, afternoon or evening.",
    "Kaunsa din aur slot chahiye? Subah, dopahar ya shaam?",
    "किस दिन और किस समय आएँ? सुबह, दोपहर या शाम?",
    "எந்த நாள், எந்த நேரம்? காலை, மதியம் அல்லது மாலை?",
  ],
  badDate: [
    "Please choose today or the next three days, excluding Sundays.",
    "Aaj se agle 3 din tak ka din chunein, Sunday chhod kar.",
    "आज से अगले तीन दिनों में रविवार छोड़कर कोई दिन चुनें।",
    "இன்று முதல் மூன்று நாட்களுக்குள் ஞாயிறு தவிர வேறு நாள் தேர்ந்தெடுக்கவும்.",
  ],
  morning: ["morning", "subah", "सुबह", "காலை"],
  afternoon: ["afternoon", "dopahar", "दोपहर", "மதியம்"],
  evening: ["evening", "shaam", "शाम", "மாலை"],
  reattempt: [
    "Schedule delivery for {value}? Please confirm.",
    "{value} ko delivery pakki kar dein?",
    "{value} की डिलीवरी पक्की करें?",
    "{value} டெலிவரியை உறுதிப்படுத்தலாமா?",
  ],
  address_update: [
    "Update the delivery address to {value}?",
    "Naya address {value} confirm karein?",
    "नया पता {value} पक्का करें?",
    "புதிய முகவரி {value} சரியா?",
  ],
  prepaid: [
    "Switch to prepaid and request a payment link from Dellivery?",
    "Prepaid kar dein aur Dellivery se payment link mangwayein?",
    "ऑनलाइन भुगतान चुनें और डेलिवरी से लिंक मँगाएँ?",
    "ஆன்லைன் கட்டணத்திற்கு மாற்றி இணைப்பு கோரவா?",
  ],
  rto: [
    "Please confirm. Should we return this parcel to the sender?",
    "Confirm karein, parcel wapas bhej dein?",
    "कृपया पुष्टि करें। पार्सल वापस भेज दें?",
    "பார்சலை அனுப்பியவரிடம் திருப்பி அனுப்பவா?",
  ],
  ask_pin: [
    "What’s the six-digit PIN for that address?",
    "Is address ka 6 digit PIN kya hai?",
    "इस पते का छह अंकों वाला पिन कोड क्या है?",
    "இந்த முகவரியின் ஆறு இலக்க அஞ்சல் குறியீடு என்ன?",
  ],
  pin: [
    "That PIN is invalid or outside our service area. Please send a different six-digit PIN.",
    "Yeh PIN galat hai ya service area se bahar hai. Doosra 6 digit PIN bhejein.",
    "यह पिन गलत है या सेवा क्षेत्र से बाहर है। दूसरा छह अंकों का पिन भेजें।",
    "இந்தப் பகுதியில் சேவை இல்லை அல்லது குறியீடு தவறு. வேறு ஆறு இலக்க அஞ்சல் குறியீடு அனுப்பவும்.",
  ],
  landmark: [
    "What landmark is nearby?",
    "Paas ka landmark batayein.",
    "पास की कोई निशानी बताएँ।",
    "அருகில் உள்ள அடையாளம் என்ன?",
  ],
  change: [
    "Okay, what should we change?",
    "Theek hai, kya badalna hai?",
    "ठीक है, क्या बदलना है?",
    "சரி, என்ன மாற்ற வேண்டும்?",
  ],
  remind: [
    "Do you still need help with this delivery?",
    "Delivery mein abhi bhi help chahiye?",
    "क्या अभी भी डिलीवरी में मदद चाहिए?",
    "டெலிவரிக்கு இன்னும் உதவி வேண்டுமா?",
  ],
  no_promise: [
    "I can’t offer discounts, refunds or free delivery. Would you prefer another attempt or a return?",
    "Discount, refund ya free delivery nahi de sakte. Dobara aayein ya return karein?",
    "छूट, रिफंड या मुफ्त डिलीवरी नहीं दे सकते। दोबारा आएँ या वापस भेजें?",
    "தள்ளுபடி, பணம் திரும்புதல் அல்லது இலவச டெலிவரி வழங்க முடியாது. மீண்டும் வரவா அல்லது திருப்பி அனுப்பவா?",
  ],
  redirect: [
    "I can help with your delivery. What would you like to change?",
    "Main delivery mein help kar sakta hoon. Kya badalna hai?",
    "मैं डिलीवरी में मदद कर सकता हूँ। क्या बदलना है?",
    "டெலிவரிக்கு உதவ முடியும். என்ன மாற்ற வேண்டும்?",
  ],
  close_politely: [
    "Sorry for the trouble. I’ll close this chat. You can ask for a human here if needed.",
    "Takleef ke liye maaf karein. Chat band kar rahe hain. Zaroorat ho toh human agent maangein.",
    "असुविधा के लिए माफ़ करें। चैट बंद कर रहे हैं। ज़रूरत हो तो कर्मचारी से बात करने को कहें।",
    "சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறேன். தேவைப்பட்டால் இங்கு உதவியாளரைக் கேளுங்கள்.",
  ],
  opt_out: [
    "You’re opted out. No more messages will be sent.",
    "Aapko ab messages nahi bheje jayenge.",
    "अब आपको संदेश नहीं भेजे जाएँगे।",
    "இனி உங்களுக்கு செய்திகள் அனுப்பப்படாது.",
  ],
  done: [
    "Delivery scheduled for {value}. Thank you!",
    "Delivery {value} ke liye pakki hai. Shukriya!",
    "डिलीवरी {value} के लिए तय है। धन्यवाद!",
    "டெலிவரி {value} உறுதி செய்யப்பட்டது. நன்றி!",
  ],
  saved: [
    "Your delivery address has been updated.",
    "Address update ho gaya hai.",
    "पता बदल दिया गया है।",
    "முகவரி மாற்றப்பட்டது.",
  ],
  paid: [
    "Switched to prepaid. Dellivery will send the payment link.",
    "Prepaid ho gaya. Dellivery payment link bhejega.",
    "ऑनलाइन भुगतान चुना गया। डेलिवरी लिंक भेजेगा।",
    "ஆன்லைன் கட்டணத்திற்கு மாற்றப்பட்டது. Dellivery இணைப்பை அனுப்பும்.",
  ],
  returned: [
    "Return to sender confirmed. Thank you.",
    "Return confirm ho gaya hai. Shukriya.",
    "वापसी की पुष्टि हो गई। धन्यवाद।",
    "திருப்பி அனுப்ப உறுதி செய்யப்பட்டது. நன்றி.",
  ],
  human: [
    "I’ve flagged this for our delivery team to review.",
    "Delivery team ko review ke liye bhej diya hai.",
    "हमारी टीम को जाँच के लिए भेज दिया है।",
    "எங்கள் குழுவின் பரிசீலனைக்கு அனுப்பியுள்ளேன்.",
  ],
};
export function say(c, key, value = "") {
  return lines[key][Math.max(0, ["en", "hinglish", "hi", "ta"].indexOf(c.lang))]
    .replace("{brand}", () => c.brand)
    .replace("{value}", () => value);
}
