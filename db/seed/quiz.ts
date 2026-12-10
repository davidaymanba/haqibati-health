import type { QuizOption } from "../schema/content";

/**
 * DRAFT questions for the free BLS quiz, written from the AHA 2020 Guidelines for CPR and ECC
 * (Part 3: Adult BLS and ALS; Part 4: Pediatric BLS and ALS). Status "draft": they are not
 * shown in production until the owner reviews and publishes them (CONTENT_TODO.md).
 * Fixed ids keep the seed idempotent; re-running never overwrites the owner's edits.
 */
const SRC_ADULT =
  "AHA 2020 Guidelines for CPR and ECC, Part 3: Adult Basic and Advanced Life Support";
const SRC_PEDS =
  "AHA 2020 Guidelines for CPR and ECC, Part 4: Pediatric Basic and Advanced Life Support";

type Q = {
  promptAr: string;
  promptEn: string;
  options: QuizOption[];
  correctIndex: number;
  explanationAr: string;
  explanationEn: string;
  source: string;
};

const o = (ar: string, en: string): QuizOption => ({ ar, en });

const QUESTIONS: Q[] = [
  {
    promptAr: "ما معدل الضغطات الموصى به للبالغ أثناء الإنعاش القلبي الرئوي؟",
    promptEn: "What compression rate is recommended for an adult during CPR?",
    options: [
      o("٦٠–٨٠ ضغطة في الدقيقة", "60–80 per minute"),
      o("٨٠–١٠٠ ضغطة في الدقيقة", "80–100 per minute"),
      o("١٠٠–١٢٠ ضغطة في الدقيقة", "100–120 per minute"),
      o("١٢٠–١٤٠ ضغطة في الدقيقة", "120–140 per minute"),
    ],
    correctIndex: 2,
    explanationAr: "يوصى بمعدل ١٠٠ إلى ١٢٠ ضغطة في الدقيقة.",
    explanationEn: "A rate of 100 to 120 compressions per minute is recommended.",
    source: SRC_ADULT,
  },
  {
    promptAr: "ما عمق الضغطات الموصى به للبالغ؟",
    promptEn: "What compression depth is recommended for an adult?",
    options: [
      o("نحو ٣ سم", "About 3 cm"),
      o("٥ سم على الأقل، دون تجاوز ٦ سم", "At least 5 cm, but not more than 6 cm"),
      o("نحو ٨ سم", "About 8 cm"),
      o("لا يوجد حد معيّن", "There is no specific limit"),
    ],
    correctIndex: 1,
    explanationAr: "يوصى بعمق ٥ سم على الأقل (٢ إنش) مع تجنّب تجاوز ٦ سم (٢٫٤ إنش).",
    explanationEn: "At least 5 cm (2 in), avoiding more than 6 cm (2.4 in).",
    source: SRC_ADULT,
  },
  {
    promptAr: "ما نسبة الضغطات إلى الأنفاس لمنقذ واحد مع بالغ؟",
    promptEn: "What is the compression-to-breath ratio for a single rescuer with an adult?",
    options: [o("١٥:٢", "15:2"), o("٣٠:٢", "30:2"), o("٣٠:١", "30:1"), o("٥:١", "5:1")],
    correctIndex: 1,
    explanationAr: "النسبة ٣٠ ضغطة إلى نفَسين للبالغ، بمنقذ واحد أو اثنين، دون مجرى هوائي متقدم.",
    explanationEn:
      "30 compressions to 2 breaths for an adult, with one or two rescuers and no advanced airway.",
    source: SRC_ADULT,
  },
  {
    promptAr: "ما أقصى مدة للتحقق من النبض؟",
    promptEn: "What is the maximum time to spend checking for a pulse?",
    options: [
      o("١٠ ثوانٍ", "10 seconds"),
      o("١٥ ثانية", "15 seconds"),
      o("٣٠ ثانية", "30 seconds"),
      o("دقيقة كاملة", "A full minute"),
    ],
    correctIndex: 0,
    explanationAr: "لا يزيد التحقق من النبض عن ١٠ ثوانٍ، ثم تبدأ الضغطات إن لم يُتأكَّد من وجود النبض.",
    explanationEn: "No more than 10 seconds; start compressions if a pulse is not definitely felt.",
    source: SRC_ADULT,
  },
  {
    promptAr: "لماذا يجب السماح بارتداد الصدر الكامل بعد كل ضغطة؟",
    promptEn: "Why should the chest be allowed to recoil fully after each compression?",
    options: [
      o(
        "ليمتلئ القلب بالدم قبل الضغطة التالية",
        "So the heart can refill with blood before the next compression",
      ),
      o("لتقليل تعب المنقذ", "To reduce rescuer fatigue"),
      o("لتسهيل إعطاء الأنفاس", "To make giving breaths easier"),
      o("ليس له أهمية تُذكر", "It does not matter much"),
    ],
    correctIndex: 0,
    explanationAr:
      "الارتداد الكامل يسمح بعودة الدم إلى القلب، والاتكاء على الصدر بين الضغطات يقلّل فعالية الإنعاش.",
    explanationEn:
      "Full recoil lets blood return to the heart; leaning on the chest between compressions reduces CPR effectiveness.",
    source: SRC_ADULT,
  },
  {
    promptAr: "عند الحاجة إلى إيقاف الضغطات (مثلًا لتحليل نظم القلب)، ما المدة القصوى المقبولة؟",
    promptEn:
      "When compressions must pause (for example, for rhythm analysis), what is the maximum acceptable pause?",
    options: [
      o("أقل من ١٠ ثوانٍ", "Less than 10 seconds"),
      o("نحو ٢٠ ثانية", "About 20 seconds"),
      o("نحو ٣٠ ثانية", "About 30 seconds"),
      o("دقيقة واحدة", "One minute"),
    ],
    correctIndex: 0,
    explanationAr: "يجب تقليل مقاطعة الضغطات قدر الإمكان، وألّا يزيد التوقف عن ١٠ ثوانٍ.",
    explanationEn: "Interruptions should be minimised and kept under 10 seconds.",
    source: SRC_ADULT,
  },
  {
    promptAr: "متى يُستخدم جهاز الصدمات الكهربائية الآلي (AED) بعد وصوله؟",
    promptEn: "When should an automated external defibrillator (AED) be used once it arrives?",
    options: [
      o("في أسرع وقت ممكن", "As soon as possible"),
      o("بعد ٥ دورات من الإنعاش أولًا", "Only after 5 cycles of CPR"),
      o("بعد وصول الإسعاف فقط", "Only once EMS arrives"),
      o("بعد التحقق من النبض لمدة دقيقة", "After a one-minute pulse check"),
    ],
    correctIndex: 0,
    explanationAr: "يُستخدم جهاز AED فور توفره، مع استمرار الضغطات حتى يصبح جاهزًا.",
    explanationEn:
      "Use the AED as soon as it is available, continuing compressions until it is ready.",
    source: SRC_ADULT,
  },
  {
    promptAr: "ما نسبة الضغطات إلى الأنفاس عند إنعاش رضيع بمنقذَين؟",
    promptEn: "What is the compression-to-breath ratio for infant CPR with two rescuers?",
    options: [o("٣٠:٢", "30:2"), o("١٥:٢", "15:2"), o("٥:١", "5:1"), o("٣:١", "3:1")],
    correctIndex: 1,
    explanationAr: "للرضع والأطفال: ١٥:٢ بمنقذَين، و٣٠:٢ بمنقذ واحد.",
    explanationEn: "For infants and children: 15:2 with two rescuers, 30:2 with one rescuer.",
    source: SRC_PEDS,
  },
  {
    promptAr: "ما عمق الضغطات الموصى به للرضيع؟",
    promptEn: "What compression depth is recommended for an infant?",
    options: [
      o("ثلث قطر الصدر على الأقل (نحو ٤ سم)", "At least one third of the chest depth (about 4 cm)"),
      o("٥–٦ سم", "5–6 cm"),
      o("نحو ١ سم", "About 1 cm"),
      o("نصف قطر الصدر", "Half of the chest depth"),
    ],
    correctIndex: 0,
    explanationAr: "ثلث القطر الأمامي الخلفي للصدر على الأقل، أي نحو ٤ سم (١٫٥ إنش) للرضيع.",
    explanationEn:
      "At least one third of the anteroposterior chest diameter, about 4 cm (1.5 in) in infants.",
    source: SRC_PEDS,
  },
  {
    promptAr: "بالغ له نبض لكنه لا يتنفس طبيعيًا: كم مرة تُعطى الأنفاس الإنقاذية؟",
    promptEn:
      "An adult has a pulse but is not breathing normally. How often should rescue breaths be given?",
    options: [
      o("نفَس كل ٦ ثوانٍ", "One breath every 6 seconds"),
      o("نفَس كل ثانيتين", "One breath every 2 seconds"),
      o("نفَس كل ١٥ ثانية", "One breath every 15 seconds"),
      o("نفَسان كل دقيقة", "Two breaths every minute"),
    ],
    correctIndex: 0,
    explanationAr:
      "نفَس واحد كل ٦ ثوانٍ تقريبًا (١٠ أنفاس في الدقيقة)، مع التحقق من النبض كل دقيقتين تقريبًا.",
    explanationEn:
      "About one breath every 6 seconds (10 breaths per minute), checking the pulse about every 2 minutes.",
    source: SRC_ADULT,
  },
  {
    promptAr: "أين توضع اليدان عند الضغط على صدر بالغ؟",
    promptEn: "Where are the hands placed for chest compressions on an adult?",
    options: [
      o("النصف السفلي من عظمة القص", "The lower half of the breastbone (sternum)"),
      o("أعلى البطن", "The upper abdomen"),
      o("الجهة اليسرى من الصدر", "The left side of the chest"),
      o("أعلى عظمة القص قرب العنق", "The top of the breastbone near the neck"),
    ],
    correctIndex: 0,
    explanationAr: "توضع اليدان على النصف السفلي من عظمة القص في منتصف الصدر.",
    explanationEn: "The hands go on the lower half of the sternum, in the centre of the chest.",
    source: SRC_ADULT,
  },
  {
    promptAr: "عند وجود أكثر من منقذ، كل كم يُبدَّل من يقوم بالضغطات؟",
    promptEn: "With more than one rescuer, how often should the person doing compressions switch?",
    options: [
      o("كل دقيقتين تقريبًا", "About every 2 minutes"),
      o("كل ١٠ دقائق", "Every 10 minutes"),
      o("عند وصول الإسعاف فقط", "Only when EMS arrives"),
      o("لا يُبدَّل", "They should not switch"),
    ],
    correctIndex: 0,
    explanationAr:
      "يُبدَّل الضاغط كل دقيقتين تقريبًا (أو عند التعب) لتجنّب ضعف جودة الضغطات، مع أقل مقاطعة ممكنة.",
    explanationEn:
      "Switch about every 2 minutes (or sooner if tired) to avoid a drop in quality, with minimal interruption.",
    source: SRC_ADULT,
  },
];

export const QUIZ_SEED = QUESTIONS.map((q, i) => ({
  ...q,
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  quiz: "bls",
  status: "draft" as const,
  sort: i,
}));
