import { safeLocalStorageGet, safeLocalStorageSet, safeBase64ToUint8Array } from "../lib/utils";

export const AI_PROVIDERS = {
  gemini: { 
    name: 'Google Gemini', 
    keyName: 'gemini_api_key', 
    baseURL: 'https://generativelanguage.googleapis.com/v1beta', 
    defaultModel: 'gemini-3-flash-preview',
    isFree: true,
    models: [
      'gemini-3-flash-preview',
      'gemini-4-hydrogen',
      'gemini-4-argon',
      'gemini-4-carbon',
      'gemini-3.8-flash',
      'gemini-3.7-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.1-pro-preview',
      'gemini-3.1-flash-lite-preview',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-1.5-flash',
      'gemini-1.5-pro',
      'gemini-3.8-flash-lite-tts',
      'gemini-3.8-flash-tts',
      'gemini-3.1-flash-tts-preview',
      'gemini-3.5-transcribe',
      'gemini-2.5-flash-image',
      'gemini-3.1-flash-image',
      'gemini-3.1-flash-lite-image',
      'gemini-nano-banana-2.1',
      'gemini-3-pro-image-preview',
      'gemini-3.1-flash-image-preview',
    ]
  },
  kilo: {
    name: 'Kilo AI (Free Models)',
    keyName: 'kilo_api_key',
    baseURL: 'https://ai-gateway.kilo.ai/api/v1',
    defaultModel: 'kilo-auto/free',
    isFree: true,
    models: [
      'kilo-auto/free',
      'nvidia/nemotron-3.5-super-vl:free',
      'baidu/ernie-5.5-flash-preview:free',
      'nvidia/nemotron-3.5-lightning:free',
      'cohere/north-mini-code:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
      'liquid/lfm-3-1.7b:free',
      'dots-studio/dots-3-note-preview:free',
      'inclusionai/ling-3.2-flash:free',
      'particle-ai/particle-1:free',
      'openrouter/free',
      'reflection/beam-free',
      'stealth/glyph-cluster',
    ]
  },
  groq: { 
    name: 'Groq', 
    keyName: 'groq_api_key', 
    baseURL: 'https://api.groq.com/openai/v1', 
    defaultModel: 'llama-3.3-70b-versatile',
    isFree: true,
    models: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'deepseek-r1-distill-llama-70b',
      'qwen-qwq-32b',
      'llama-3.2-90b-vision-preview',
      'mixtral-8x7b-32768',
      'gemma2-9b-it'
    ]
  },
  deepseek: { 
    name: 'DeepSeek', 
    keyName: 'deepseek_api_key', 
    baseURL: 'https://api.deepseek.com/v1', 
    defaultModel: 'deepseek-chat',
    isFree: true,
    models: ['deepseek-chat', 'deepseek-reasoner']
  },
  openrouter: { 
    name: 'OpenRouter (Free Models)', 
    keyName: 'openrouter_api_key', 
    baseURL: 'https://openrouter.ai/api/v1', 
    defaultModel: 'nvidia/nemotron-3.5-super-vl:free',
    isFree: true,
    models: [
      'nvidia/nemotron-3.5-super-vl:free',
      'baidu/ernie-5.5-flash-preview:free',
      'nvidia/nemotron-3.5-lightning:free',
      'cohere/north-mini-code:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
      'liquid/lfm-3-1.7b:free',
      'dots-studio/dots-3-note-preview:free',
      'inclusionai/ling-3.2-flash:free',
      'particle-ai/particle-1:free',
      'thinkingmachines/inkling-2-small:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'deepseek/deepseek-r1:free',
      'qwen/qwen-2.5-72b-instruct:free',
      'google/gemma-2-9b-it:free',
      'mistralai/mistral-7b-instruct:free'
    ]
  },
  routeway: {
    name: 'Routeway (Free Models)',
    keyName: 'routeway_api_key',
    baseURL: 'https://api.routeway.ai/v1',
    defaultModel: 'step-3.5-flash:free',
    isFree: true,
    models: [
      'step-3.5-flash:free',
      'arcee-ai/trinity-large-preview:free',
      'nvidia/nemotron-3-nano-30b-a3b:free',
      'mistral/devstral-2-2512:free',
      'minimax/minimax-m2:free',
      'nvidia/nemotron-nano-9b-v2:free',
      'deepseek/r1-distill-qwen-32b:free',
      'meta/llama-3.3-70b-instruct:free',
      'meta/llama-3.2-3b-instruct:free',
      'meta/llama-3.2-1b-instruct:free',
      'meta/llama-3.1-8b-instruct:free',
      'mistral/mistral-nemo-instruct:free',
      'moonshotai/kimi-k2-0905:free',
      'openai/gpt-oss-120b:free',
      'z-ai/glm-4.5-air:free',
      'deepseek-r1:free',
      'deepseek-v3:free'
    ]
  },
  pollinations: {
    name: 'Pollinations (Free Images)',
    keyName: '',
    baseURL: 'https://image.pollinations.ai/prompt',
    defaultModel: 'flux',
    isFree: true,
    models: ['flux', 'turbo', 'sana']
  },
  pollinations_text: {
    name: 'Pollinations Text (Free)',
    keyName: '',
    baseURL: 'https://text.pollinations.ai/openai',
    defaultModel: 'openai-fast',
    isFree: true,
    models: ['openai-fast', 'openai', 'deepseek-reasoning', 'mistral', 'llama', 'qwen']
  },
  mistral: { 
    name: 'Mistral', 
    keyName: 'mistral_api_key', 
    baseURL: 'https://api.mistral.ai/v1', 
    defaultModel: 'mistral-small-latest',
    isFree: true,
    models: [
      'mistral-small-latest',
      'mistral-medium-latest',
      'mistral-large-latest',
      'open-mistral-7b',
      'open-mixtral-8x7b'
    ]
  },
  huggingface: { 
    name: 'Hugging Face', 
    keyName: 'hf_api_key', 
    baseURL: 'https://router.huggingface.co/v1', 
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct:free',
    isFree: true,
    models: [
      'Qwen/Qwen2.5-72B-Instruct:free',
      'Qwen/Qwen2.5-Coder-32B-Instruct:free',
      'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B:free',
      'mistralai/Mistral-7B-Instruct-v0.3:free',
      'HuggingFaceH4/zephyr-7b-beta:free',
      'google/gemma-2-9b-it:free',
      'microsoft/Phi-3.5-mini-instruct:free',
      'Qwen/Qwen3-0.6B:free',
      'Qwen/Qwen3-14B:free',
      'deepseek-ai/DeepSeek-V3.2:free',
      'cohere/north-mini-code:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'baidu/ernie-5.5-flash-preview:free',
      'dots-studio/dots-3-note-preview:free',
      'nvidia/nemotron-3.5-lightning:free',
      'liquid/lfm-3-1.7b:free',
      'particle-ai/particle-1:free',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
      'Qwen/Qwen2.5-72B-Instruct',
      'meta-llama/Llama-3.3-70B-Instruct',
      'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B'
    ]
  },
};

export type AIProviderKey = keyof typeof AI_PROVIDERS;

export const sanitizeGeminiModel = (model?: string | null, kind: 'text' | 'tts' | 'image' = 'text'): string => {
  const clean = (model || '').trim();
  const defaults = {
    text: 'gemini-3-flash-preview',
    tts: 'gemini-3.8-flash-lite-tts',
    image: 'gemini-2.5-flash-image',
  };
  if (!clean || clean === 'gemini-4-helium' || clean === 'gemini-3-flash') {
    return defaults[kind];
  }
  return clean;
};


export const VOICES = (() => {
  const FIRST_NAMES = [
    'طارق', 'ليلى', 'سليم', 'بدر', 'نور', 'فجر', 'وسيم', 'زهراء', 'جلال', 'أمل',
    'رامي', 'نورة', 'حسن', 'سلمى', 'حمزة', 'لينا', 'عمر', 'مارية', 'زيد', 'هدى',
    'يحيى', 'عائشة', 'علي', 'فاطمة', 'خالد', 'سارة', 'إبراهيم', 'منى', 'يوسف', 'داليا',
    'حميد', 'رانيا', 'سامي', 'أميرة', 'فارس', 'ندى', 'كريم', 'جنى', 'ماجد', 'ليان',
    'فادي', 'أنس', 'مريم', 'بلال', 'خديجة', 'عبد الرحمن', 'رقية', 'جعفر', 'زينب', 'حذيفة',
    'سمية', 'سلمان', 'أسماء', 'سعد', 'صفية', 'مالك', 'تسنيم', 'ياسر', 'غالية', 'معاذ',
    'غيث', 'إلياس', 'أروى', 'حسام', 'ريما', 'صالح', 'منى', 'طلال', 'نادية', 'زياد'
  ];

  const STYLES = [
    'الحجازي', 'النجدي', 'الشامي', 'المصري', 'المغربي', 'العراقي', 'اليمني', 'القرطبي',
    'الأندلسي', 'الخاشع', 'الوقور', 'النديم', 'الصافي', 'الجهوري', 'الرخيم', 'العذب',
    'الوديع', 'المطمئن', 'المرشد', 'الرشيد', 'البليغ', 'التعليمي', 'الهادئ', 'السلس',
    'المرتل', 'المجود', 'السريع', 'البطيء', 'المتزن', 'المهيب', 'الرحيم', 'الودود',
    'الحكيم', 'المشرق', 'الروحي', 'الباكي', 'المنشاوي النبرة', 'الحصري الأداء', 'البنا المحاكي',
    'الندى الصافي', 'الترتيل المريح'
  ];

  const DESCRIPTIONS = [
    'نبرة هادئة تلامس القلوب، مثالية للتلاوة الطويلة وتدبر الآيات.',
    'وضوح فائق في مخارج الحروف والصفات، ممتاز لتعليم القرآن وحفظ الآيات.',
    'صوت جهوري يملأ النفس مهابة وخشوعاً عند تلاوة آيات الوعيد والوعد.',
    'ترتيل سلس ومريح للأذن، مثالي للاستماع المتواصل أثناء العمل أو الراحة.',
    'نغمة روحانية دافئة بنبرة وقورة تجمع بين السكينة والإتقان المتناهي.',
    'صوت عذب نقي كنسيم الفجر، يبعث الأمل والطمأنينة في النفس.',
    'أداء كلاسيكي فخم بنبرة مهيبة تحاكي أسلوب كبار قراء الحرمين الشريفين.',
    'صوت رقيق وهادئ جداً، ممتاز للاستماع قبل النوم أو في خلوات العبادة.',
    'قراءة حدر سريعة متزنة، ممتازة لمراجعة الحفظ اليومي وتثبيت الآيات والسور.',
    'ترتيل متقن بمخارج حروف واضحة جداً ونبرة دافئة قريبة من القلب.',
    'صوت وقور بنبرة عميقة، يجسد الخشوع والتدبر في كل كلمة وآية.',
    'صوت حيوي ممتلئ بالطاقة والنقاء، يعطي نشاطاً وحيوية أثناء الاستماع.',
    'أداء متمكن يجمع بين عذوبة الصوت وقوة النبرة، مناسب لجميع السور.',
    'نبرة مطمئنة تحمل السكينة والسلام، تريح البال وتذهب الحزن والهم.',
    'صوت خاشع يميل إلى التباكي والتدبر، يؤثر في النفوس ويزيد الخشوع.',
    'تلاوة ندية ناصعة النقاء، تبرز جمال اللحن القرآني ومخارج الحروف بدقة.',
    'أداء تقليدي عريق بروح من عبق التاريخ والقرون الأولى، يملأ الصدر إيماناً.',
    'صوت عذب انسيابي كجريان الماء، مريح للغاية ومناسب لتكرار الآيات.',
    'صوت جهوري رصين ومحكم، يبث القوة والوقار في تلاوة سور القرآن الكريم.',
    'ترتيل تعليمي متزن مع وقفات دقيقة تتيح للمستمع ترديد الآيات والتعلم.',
    'نبرة صافية ممتدة الأصوات، تناسب المقامات الروحية الهادئة والمريحة.',
    'تلاوة وقورة بنبرة متوسطة تجمع بين السرعة والتدبر، مثالية للورد اليومي.',
    'صوت عذب ذو صدى طبيعي رائع، يملأ أركان الغرفة بالبهجة والسكينة.',
    'أداء مميز بنكهة مشرقية أصيلة، يجذب الأسماع والقلوب من أول آية.',
    'نبرة دافئة ومحببة جداً للأطفال، تشجعهم على الاستماع والمحاكاة والحفظ.',
    'صوت شجي يجمع بين الرقة والقوة، يعبر عن جمال وإعجاز الكلمات القرآنية.',
    'ترتيل هادئ بمستويات صوت متزنة وبدون تذبذب، يعين على التركيز العميق.',
    'صوت وقور يناسب السور المكية وآيات القصص والتدبر العميق في الكون.',
    'تلاوة منعشة وصافية بنبرة حيوية تبث النشاط والراحة في ذات الوقت.',
    'أداء فخم ومخارج حروف ذهبية، تليق بعظمة ومكانة كلام رب العالمين.'
  ];

  const baseVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Zephyr'];
  
  const voicesList = [
    { id: 'Zephyr', name: 'Zephyr', desc: 'متوازن وعصري', baseVoice: 'Zephyr' },
    { id: 'Kore', name: 'Kore', desc: 'لطيف ودافئ', baseVoice: 'Kore' },
    { id: 'Puck', name: 'Puck', desc: 'احترافي وواضح', baseVoice: 'Puck' },
    { id: 'Charon', name: 'Charon', desc: 'قوي وعميق', baseVoice: 'Charon' },
    { id: 'Fenrir', name: 'Fenrir', desc: 'رنان ومؤثر', baseVoice: 'Fenrir' },
    { id: 'Aoede', name: 'Aoede', desc: 'ناعم ومتطور', baseVoice: 'Aoede' },
    { id: 'Leda', name: 'Leda', desc: 'حيوي ونقي', baseVoice: 'Leda' },
    { id: 'Tariq', name: 'Tariq', desc: 'قوي وحكيم - مستوحى من وقار التلاوات التقليدية', baseVoice: 'Charon' },
    { id: 'Layl', name: 'Layl', desc: 'هادئ ليلي - مثالي للتلاوة الخاشعة والتأمل', baseVoice: 'Aoede' },
    { id: 'Safa', name: 'Safa', desc: 'عالي ونقي - مناسب للقراءات السريعة والواضحة', baseVoice: 'Puck' },
    { id: 'Badr', name: 'Badr', desc: 'قوي ورنان - صوت جهوري يعطي هيبة للتلاوة', baseVoice: 'Fenrir' },
    { id: 'Noor', name: 'Noor', desc: 'لطيف ودافئ - نبرة مطمئنة تلامس القلوب', baseVoice: 'Kore' },
    { id: 'Fajr', name: 'Fajr', desc: 'نقي وحيوي - بداية مشرقة ومنعشة للتلاوة', baseVoice: 'Leda' },
    { id: 'Waseem', name: 'Waseem', desc: 'احترافي - أداء منضبط ومناسب للتعليم', baseVoice: 'Puck' },
    { id: 'Zahra', name: 'Zahra', desc: 'متطور - لمسة عصرية في الأداء', baseVoice: 'Aoede' },
    { id: 'Jalal', name: 'Jalal', desc: 'عميق - صوت يملأ المكان بالخشوع', baseVoice: 'Fenrir' },
    { id: 'Amal', name: 'Amal', desc: 'مليء بالأمل - صوت يبعث الراحة والسكينة', baseVoice: 'Kore' },
    { id: 'Rami', name: 'Rami', desc: 'حيوي - أداء نشط وقوي', baseVoice: 'Charon' },
    { id: 'Noura', name: 'Noura', desc: 'ناعم - رقة في الأداء', baseVoice: 'Leda' },
    { id: 'Hassan', name: 'Hassan', desc: 'ودود - صوت قريب من القلب', baseVoice: 'Puck' },
    { id: 'Salma', name: 'Salma', desc: 'رقيق - عذوبة في التلاوة', baseVoice: 'Aoede' },
    { id: 'Hamza', name: 'Hamza', desc: 'قوي - صوت جبل ثابت', baseVoice: 'Fenrir' },
    { id: 'Lina', name: 'Lina', desc: 'صافي - نقاء عالٍ في الصوت', baseVoice: 'Kore' },
    { id: 'Omar', name: 'Omar', desc: 'وقور - هيبة وخشوع', baseVoice: 'Charon' },
    { id: 'Marya', name: 'Marya', desc: 'مؤثر - عاطفة في الأداء', baseVoice: 'Aoede' },
    { id: 'Zaid', name: 'Zaid', desc: 'رصين - أداء متزن', baseVoice: 'Puck' },
    { id: 'Huda', name: 'Huda', desc: 'مرشد - توضيح مخارج الحروف', baseVoice: 'Leda' },
    { id: 'Yahya', name: 'Yahya', desc: 'حيوي - طاقة في القراءة', baseVoice: 'Fenrir' },
    { id: 'Aisha', name: 'Aisha', desc: 'لطيف - نعومة ووضوح', baseVoice: 'Kore' },
    { id: 'Ali', name: 'Ali', desc: 'واضح - دقة في الأداء', baseVoice: 'Puck' },
    { id: 'Fatima', name: 'Fatima', desc: 'خشوع - ترتيل خاشع', baseVoice: 'Aoede' },
    { id: 'Khalid', name: 'Khalid', desc: 'رخيم - صوت مريح للأذن', baseVoice: 'Charon' },
    { id: 'Sarah', name: 'Sarah', desc: 'عذب - سلاسة في التلاوة', baseVoice: 'Kore' },
    { id: 'Ibrahim', name: 'Ibrahim', desc: 'رزين - وقار وثبات', baseVoice: 'Fenrir' },
    { id: 'Mona', name: 'Mona', desc: 'مطمئن - سكينة في الصوت', baseVoice: 'Kore' },
    { id: 'Yusuf', name: 'Yusuf', desc: 'جذاب - أداء يشد الانتباه', baseVoice: 'Zephyr' },
    { id: 'Layla', name: 'Layla', desc: 'رقيق - هدوء وسلام', baseVoice: 'Aoede' },
    { id: 'Mustafa', name: 'Mustafa', desc: 'متمكن - أداء قوي', baseVoice: 'Charon' },
    { id: 'Dalia', name: 'Dalia', desc: 'صافي - وضوح تام', baseVoice: 'Leda' },
    { id: 'Hamid', name: 'Hamid', desc: 'وديع - طمأنينة', baseVoice: 'Kore' },
    { id: 'Rania', name: 'Rania', desc: 'دافئ - عاطفة نبيلة', baseVoice: 'Aoede' },
    { id: 'Sami', name: 'Sami', desc: 'سلس - أداء انسيابي', baseVoice: 'Puck' },
    { id: 'Amira', name: 'Amira', desc: 'راقي - أداء فخم', baseVoice: 'Leda' },
    { id: 'Faris', name: 'Faris', desc: 'حماسي - قوة وشجاعة', baseVoice: 'Fenrir' },
    { id: 'Nada', name: 'Nada', desc: 'لطيف - رقة وجمال', baseVoice: 'Kore' },
    { id: 'Kareem', name: 'Kareem', desc: 'كريم - صوت سخي', baseVoice: 'Charon' },
    { id: 'Jana', name: 'Jana', desc: 'براق - إشراق في الصوت', baseVoice: 'Leda' },
    { id: 'Majid', name: 'Majid', desc: 'مهيب - جلال في القراءة', baseVoice: 'Fenrir' },
    { id: 'Layan', name: 'Layan', desc: 'ناعم - انسيابية كاملة', baseVoice: 'Aoede' },
    { id: 'Fadi', name: 'Fadi', desc: 'صريح - وضوح مباشر', baseVoice: 'Puck' }
  ];

  const generatedIds = new Set(voicesList.map(v => v.id.toLowerCase()));

  let index = 1;
  while (voicesList.length < 1000) {
    const firstName = FIRST_NAMES[index % FIRST_NAMES.length];
    const style = STYLES[(index * 3) % STYLES.length];
    const baseVoice = baseVoices[(index * 7) % baseVoices.length];
    const desc = DESCRIPTIONS[(index * 13) % DESCRIPTIONS.length];

    const voiceName = `${firstName} ${style}`;
    const id = `Voice_${index}`;

    if (!generatedIds.has(id.toLowerCase())) {
      voicesList.push({
        id,
        name: voiceName,
        desc: `${desc} (صوت أساسي: ${baseVoice})`,
        baseVoice
      });
      generatedIds.add(id.toLowerCase());
    }
    index++;
  }

  return voicesList;
})();

export const getDynamicModelsList = (provider: AIProviderKey): string[] => {
  const providerEntry = AI_PROVIDERS[provider] as any;
  const baseModels: string[] = [...(providerEntry?.models || (providerEntry?.defaultModel ? [providerEntry.defaultModel] : []))];
  const cached = safeLocalStorageGet(`dynamic_models_${provider}`);
  let dynamicModels: string[] = [];
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        dynamicModels = parsed.filter((m): m is string => typeof m === 'string' && m.trim().length > 0 && m.trim() !== 'gemini-4-helium' && m.trim() !== 'gemini-3-flash');
      }
    } catch (e) {
      console.error("Error parsing dynamic models from localStorage:", e);
    }
  }

  return Array.from(new Set([...baseModels, ...dynamicModels])).filter((m) => m !== 'gemini-4-helium' && m !== 'gemini-3-flash');
};

export const getDynamicImageModelsList = (provider: AIProviderKey): string[] => {
  if (provider === 'gemini') {
    const curatedImage = [
      'gemini-2.5-flash-image',
      'gemini-3.1-flash-image',
      'gemini-3.1-flash-lite-image',
      'gemini-nano-banana-2.1',
      'gemini-3-pro-image-preview',
      'gemini-3.1-flash-image-preview',
    ];
    const dynamicAll = getDynamicModelsList('gemini');
    const dynamicImage = dynamicAll.filter(
      (m) => m.includes('image') || m.includes('nano-banana') || m.includes('imagen')
    );
    return Array.from(new Set([...curatedImage, ...dynamicImage]));
  }
  if (provider === 'pollinations') {
    return Array.from(new Set(['flux', 'turbo', 'sana', ...getDynamicModelsList('pollinations')]));
  }
  return getDynamicModelsList(provider);
};

export const normalizeApiKeyInput = (raw?: string | null): string => {
  if (!raw || typeof raw !== 'string') return '';
  let k = raw.trim();
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
    k = k.slice(1, -1).trim();
  }
  k = k.replace(/^Bearer\s+/i, '').replace(/^[A-Z0-9_]+_API_KEY\s*=\s*/i, '').trim();
  return k;
};

export const getApiKey = (provider: AIProviderKey): string => {
  const providerConfig = AI_PROVIDERS[provider] as any;
  if (!providerConfig?.keyName) return '';
  const localKey = safeLocalStorageGet(providerConfig.keyName) || '';
  const trimmed = normalizeApiKeyInput(localKey);
  if (
    trimmed &&
    !['undefined', 'null', 'MY_GEMINI_API_KEY'].includes(trimmed) &&
    !trimmed.startsWith('YOUR_') &&
    trimmed.length >= 10
  ) {
    return trimmed;
  }
  return '';
};

export const setProviderApiKey = (provider: AIProviderKey, rawKey: string): void => {
  const providerConfig = AI_PROVIDERS[provider] as any;
  if (!providerConfig?.keyName) return;
  const trimmed = normalizeApiKeyInput(rawKey);
  if (trimmed) {
    safeLocalStorageSet(providerConfig.keyName, trimmed);
  } else {
    try {
      localStorage.removeItem(providerConfig.keyName);
    } catch {
      safeLocalStorageSet(providerConfig.keyName, '');
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('api_key_updated', { detail: { provider, updated: true } }));
  }
};

export const verifyProviderApiKey = async (
  provider: AIProviderKey,
  rawKey?: string
): Promise<{ ok: boolean; message?: string; error?: string }> => {
  const providerConfig = AI_PROVIDERS[provider] as any;
  const effectiveKey = rawKey !== undefined ? normalizeApiKeyInput(rawKey) : getApiKey(provider);
  const res = await fetch('/api/verify-key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      apiKey: effectiveKey,
      baseURL: providerConfig?.baseURL,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: Boolean(res.ok && data.ok),
    message: data.message,
    error: data.error,
  };
};

export const fetchAndUpdateModels = async (provider: AIProviderKey, apiKey?: string): Promise<string[]> => {
  const effectiveKey = apiKey !== undefined ? apiKey.trim() : getApiKey(provider);
  const response = await fetch(`/api/models/${provider}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ apiKey: effectiveKey })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `خطأ من الخادم: ${response.status}`);
  }

  const data = await response.json();
  if (Array.isArray(data.models) && data.models.length > 0) {
    const providerEntry = AI_PROVIDERS[provider] as any;
    const baseModels: string[] = [...(providerEntry?.models || [])];
    const mergedModels = Array.from(new Set([...baseModels, ...data.models.filter((m: any): m is string => typeof m === 'string' && m.trim().length > 0)])).filter((m) => m !== 'gemini-4-helium' && m !== 'gemini-3-flash');
    safeLocalStorageSet(`dynamic_models_${provider}`, JSON.stringify(mergedModels));
    window.dispatchEvent(new CustomEvent('models_updated', { detail: { provider } }));
    return mergedModels;
  }
  return getDynamicModelsList(provider);
};

let lastFetchTime = 0;
let cachedResults: Record<string, string[]> | null = null;
let modelUpdaterIntervalId: ReturnType<typeof setInterval> | null = null;

export const initModelUpdater = () => {
  if (modelUpdaterIntervalId) return;
  modelUpdaterIntervalId = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    try {
      await fetchAllProvidersModels(true);
    } catch (e) {
      console.error("Failed to automatically update AI models:", e);
    }
  }, 60 * 60 * 1000);
};

export const fetchAllProvidersModels = async (force: boolean = false): Promise<Record<string, string[]>> => {
  const now = Date.now();
  if (!force && cachedResults && (now - lastFetchTime < 5 * 60 * 1000)) {
    return cachedResults;
  }

  const providers = Object.keys(AI_PROVIDERS) as AIProviderKey[];
  const results: Record<string, string[]> = {};

  await Promise.allSettled(
    providers.map(async (provider) => {
      try {
        const key = getApiKey(provider);
        const models = await fetchAndUpdateModels(provider, key);
        if (models.length > 0) {
          results[provider] = models;
        }
      } catch (e) {
        console.warn(`Failed to fetch models for ${provider}:`, e);
      }
    })
  );

  lastFetchTime = Date.now();
  cachedResults = results;
  window.dispatchEvent(new CustomEvent('models_updated'));
  return results;
};

export interface ImageGenerationConfig {
  width?: number;
  height?: number;
  aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  seed?: number;
  model?: string;
}

export interface ImageGenerationResult {
  url: string;
  modelUsed: string;
}

export const generateImageWithMeta = async (
  prompt: string,
  preferredProvider: AIProviderKey,
  config?: ImageGenerationConfig
): Promise<ImageGenerationResult> => {
  let processedPrompt = prompt.trim();
  if (processedPrompt.length > 500) {
    processedPrompt = processedPrompt.substring(0, 500);
  }

  try {
    if (preferredProvider === 'pollinations') {
      return await generateImageWithProvider(processedPrompt, 'pollinations', config);
    }
    return await generateImageWithProvider(processedPrompt, 'gemini', config);
  } catch (error) {
    console.warn(`Server-side Gemini image generation failed, falling back to Pollinations:`, error);
    return await generateImageWithProvider(processedPrompt, 'pollinations', { ...config, model: 'flux' });
  }
};

export const generateImage = async (prompt: string, preferredProvider: AIProviderKey, config?: ImageGenerationConfig): Promise<string> => {
  const result = await generateImageWithMeta(prompt, preferredProvider, config);
  return result.url;
};

const generateImageWithProvider = async (
  prompt: string,
  provider: AIProviderKey,
  config?: ImageGenerationConfig
): Promise<ImageGenerationResult> => {
  const providerConfig = AI_PROVIDERS[provider] as any;
  const model = config?.model || providerConfig.defaultModel;

  if (provider === 'gemini') {
    const requestedImageModel = sanitizeGeminiModel(config?.model, 'image');
    const response = await fetch('/api/gemini/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: getApiKey('gemini'),
        prompt,
        config: {
          ...config,
          model: requestedImageModel,
        }
      })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || response.statusText || "فشل توليد الصورة من جيميناي.");
    }
    const data = await response.json();
    if (data.data) {
      return {
        url: data.data,
        modelUsed: data.modelUsed || requestedImageModel,
      };
    }
    throw new Error("لم يتم استلام بيانات الصورة من الخادم.");
  }

  if (provider === 'pollinations') {
    const seed = config?.seed || Math.floor(Math.random() * 1000000);
    const width = config?.width || 1024;
    const height = config?.height || 1024;
    const encodedPrompt = encodeURIComponent(prompt);
    const cleanModel = (model && model.trim()) ? model.trim().split(':')[0] : 'flux';
    return {
      url: `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width}&height=${height}&model=${encodeURIComponent(cleanModel)}&seed=${seed}&nologo=true&enhance=true`,
      modelUsed: cleanModel,
    };
  }

  throw new Error(`البوابة لا تدعم الموفر ${provider} حالياً.`);
};

export const generateSmartPrompt = async (userInput: string, provider: AIProviderKey, model: string): Promise<string> => {
  const systemPrompt = `You are an expert Image Prompt Engineer for models like Midjourney, Flux, and DALL-E.
Your task is to transform a simple user description into a precise, concise, and professional English prompt.
Focus on lighting, composition, and key artistic details without hyperbole, over-exaggeration, or unnecessary complexity.
The prompt must be highly accurate, straightforward, and easy for image generation models to execute.
IMPORTANT:
- Keep the prompt concise, under 50 words to prevent errors or execution failures.
- Output ONLY the English prompt.
- DO NOT include any Arabic text.
- DO NOT include any conversational filler or introductions.
- If the input is in Arabic, translate the core concept to English precisely.
- Ensure the output is a single paragraph of descriptive, precise, and non-exaggerated English text.`;

  const response = await callAI(provider, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userInput }
  ], model);
  return response.content.trim().replace(/^(Here is your prompt:|Prompt:|الوصف:)\s*/i, '');
};

export const generateShortArabicSummary = async (userInput: string, provider: AIProviderKey, model: string): Promise<string> => {
  const systemPrompt = `أنت خبير في تلخيص الأوصاف البصرية.
مهمتك هي تحويل وصف المستخدم إلى جملة قصيرة ومركزة باللغة العربية الفصحى تصف الصورة.
يجب ألا تتجاوز الجملة 7 كلمات.
أعد الجملة فقط، بدون أي مقدمات أو تعليقات.`;

  const response = await callAI(provider, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userInput }
  ], model);
  return response.content.trim().split(/\s+/).slice(0, 7).join(' ');
};

export const generateDua = async (provider: AIProviderKey): Promise<{ title: string; arabic: string; translation: string; source: string }> => {
  const systemPrompt = `أنت خبير في الأدعية المأثورة والشرعية.
مهمتك هي توليد دعاء يومي جديد، أصيل، يوافق القرآن والسنة، ويلتزم بالشرع.
يجب أن يكون الدعاء:
1. عنواناً معبراً (title).
2. نصاً عربياً فصيحاً (arabic).
3. ترجمة إنجليزية دقيقة (translation).
4. مصدراً شرعياً عاماً أو سياقاً (source).
يجب ألا تكرر أدعية سابقة.
أعد النتيجة بصيغة JSON فقط:
{
  "title": "...",
  "arabic": "...",
  "translation": "...",
  "source": "..."
}`;

  const response = await callAIWithFailover(provider, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: "أريد دعاء اليوم الجديد." }
  ]);

  try {
    const responseText = response.content.trim();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const cleanJson = jsonMatch ? jsonMatch[0] : responseText.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse generated dua:", e);
    return {
      title: "دعاء اليوم",
      arabic: "اللهم اجعل هذا اليوم يوماً مباركاً مليئاً بالخير والبركة.",
      translation: "O Allah, make this day a blessed day full of goodness and blessings.",
      source: "دعاء عام"
    };
  }
};

export interface WebSource {
  title: string;
  url: string;
  snippet?: string;
}

export type AIMessage = {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: number;
  model?: string;
  thinking?: string;
  sources?: WebSource[];
  searchQueries?: string[];
};

export interface AIResponse {
  content: string;
  model: string;
  thinking?: string;
  sources?: WebSource[];
  searchQueries?: string[];
}

export type AIConfig = {
  responseMimeType?: string;
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  enableWebSearch?: boolean;
  enableDeepThinking?: boolean;
  allowProviderFallback?: boolean;
  timeZone?: string;
};

export const getClientTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

export const isSafeHttpUrl = (rawUrl?: string | null): boolean => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const normalizeConversationMessages = (msgs: AIMessage[]): AIMessage[] => {
  const systemMsgs = msgs.filter((m) => m.role === 'system' && typeof m.content === 'string' && m.content.trim());
  const nonSystem: AIMessage[] = [];

  for (const m of msgs) {
    if (!m || m.role === 'system') continue;
    const text = (typeof m.content === 'string' ? m.content : JSON.stringify(m.content || '')).trim();
    if (!text) continue;
    if (nonSystem.length === 0 && m.role === 'assistant') {
      // Skip welcome greeting before the first real user turn so role alternation starts with 'user'
      continue;
    }
    if (nonSystem.length > 0 && nonSystem[nonSystem.length - 1].role === m.role) {
      nonSystem[nonSystem.length - 1] = {
        ...nonSystem[nonSystem.length - 1],
        content: `${nonSystem[nonSystem.length - 1].content}\n\n${text}`,
      };
    } else {
      nonSystem.push({ role: m.role, content: text });
    }
  }

  return [...systemMsgs, ...nonSystem];
};

const BASE_SYSTEM_INSTRUCTION = `
تعليمات هامة للنموذج:
1. تجنب التكرار: لا تكرر المعلومات التي سبق ذكرها في المحادثة أو ضمن نفس الإجابة.
2. العمق والتفصيل: استخدم أسلوباً منهجياً معمقاً ومفصلاً وشاملاً يتجاوز الإجابات السطحية.
3. الحفاظ على السياق: حافظ دائماً على سياق المحادثة كاملاً، حتى لو تغير النموذج. ابنِ على النقاط السابقة.
4. الدقة والضبط الزمني: اعتمد دائماً الوقت والتاريخ الهجري والميلادي اللحظي المرفق من النظام عند سؤالك عن تاريخ اليوم أو الوقت الحالي، ولا تخمن أو تخترع تواريخ قديمة.
5. التنظيم والقراءة المريحة: اكتب بفقرات واضحة ومنفصلة بسطر فارغ، مع مسافة طبيعية بعد علامات الترقيم وتنسيق Markdown منظم.
6. الأسلوب الروحاني والعلمي: حافظ على أسلوب محترم وروحاني وعلمي يليق بتطبيق قرآني.
`;

const extractThinkTags = (rawText: string): { content: string; thinking?: string } => {
  if (!rawText) return { content: '' };
  const match = rawText.match(/<think>([\s\S]*?)<\/think>/i);
  if (!match) return { content: rawText };
  const thinking = match[1].trim();
  const content = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return { content, thinking: thinking || undefined };
};

export const callAIWithFailover = async (preferredProvider: AIProviderKey, messages: AIMessage[], customModel?: string, config?: AIConfig): Promise<AIResponse> => {
  if (!preferredProvider || !AI_PROVIDERS[preferredProvider]) {
    preferredProvider = 'gemini';
  }

  const enhancedMessages = messages.map(m => 
    m.role === 'system' ? { ...m, content: `${BASE_SYSTEM_INSTRUCTION}\n\n${m.content}` } : m
  );
  
  if (!enhancedMessages.some(m => m.role === 'system')) {
    enhancedMessages.unshift({ role: 'system', content: BASE_SYSTEM_INSTRUCTION });
  }

  // Single-shot execution without retries or re-sending if the model fails
  return await callAI(preferredProvider, enhancedMessages, customModel, config);
};

const RETRYABLE_API_STATUSES = new Set([404, 502, 503, 504]);

const fetchWithApiRetry = async (url: string, init: RequestInit, retries = 2): Promise<Response> => {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, { ...init, cache: 'no-store' });
      if (!RETRYABLE_API_STATUSES.has(response.status) || attempt === retries) {
        return response;
      }
      // Consume body before retrying to free connection
      await response.text().catch(() => {});
    } catch (err) {
      lastError = err;
      if (attempt === retries) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 350 : 800));
  }
  throw lastError instanceof Error ? lastError : new Error('Failed to reach API endpoint');
};

export const callAI = async (provider: AIProviderKey, messages: AIMessage[], customModel?: string, config?: AIConfig): Promise<AIResponse> => {
  const safeProvider: AIProviderKey = (provider && AI_PROVIDERS[provider]) ? provider : 'gemini';
  const providerConfig = AI_PROVIDERS[safeProvider] as any;
  const apiKey = getApiKey(safeProvider);
  const rawModel = customModel || providerConfig.defaultModel;
  const model = safeProvider === 'gemini' ? sanitizeGeminiModel(rawModel, 'text') : rawModel;

  const normalizedMessages = normalizeConversationMessages(messages);
  const clientTimeZone = config?.timeZone || getClientTimeZone();

  if (safeProvider === 'gemini') {
    const response = await fetchWithApiRetry('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, model, messages: normalizedMessages, config, clientTimeZone })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || response.statusText || "Gemini text generation failed.");
    }
    const text = await response.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Invalid JSON in Gemini text (${response.status}): ${text.substring(0, 100)}`);
    }
    if (!data.content && data.error) {
      throw new Error(data.error);
    }
    return {
      content: data.content || "",
      model: data.model || model,
      thinking: config?.enableDeepThinking ? (data.thinking || undefined) : undefined,
      sources: config?.enableWebSearch && Array.isArray(data.sources) && data.sources.length > 0 ? data.sources : undefined,
      searchQueries: config?.enableWebSearch && Array.isArray(data.searchQueries) && data.searchQueries.length > 0 ? data.searchQueries : undefined,
    };
  }

  const systemMessages = normalizedMessages.filter(m => m.role === 'system');
  const otherMessages = normalizedMessages.filter(m => m.role !== 'system');

  if (otherMessages.length === 0) {
    otherMessages.push({ role: 'user', content: 'مرحباً' });
  }

  const finalMessages: Array<{ role: string; content: string }> = [];
  const combinedSystemContent = systemMessages.map(m => m.content).join('\n\n');

  if (provider === 'routeway') {
    if (otherMessages.length > 0 && combinedSystemContent) {
      finalMessages.push({
        role: otherMessages[0].role,
        content: `${combinedSystemContent}\n\n${otherMessages[0].content}`
      });
      finalMessages.push(...otherMessages.slice(1).map(m => ({
        role: m.role,
        content: m.content
      })));
    } else {
      finalMessages.push(...otherMessages.map(m => ({
        role: m.role,
        content: m.content
      })));
    }
  } else {
    if (combinedSystemContent) {
      finalMessages.push({
        role: 'system',
        content: combinedSystemContent
      });
    }
    finalMessages.push(...otherMessages.map(m => ({
      role: m.role,
      content: m.content
    })));
  }

  const requestBody = {
    baseURL: providerConfig.baseURL,
    apiKey,
    model,
    messages: finalMessages,
    response_format: config?.responseMimeType === 'application/json' ? { type: 'json_object' } : undefined,
    temperature: config?.temperature,
    max_tokens: config?.maxOutputTokens,
    enableWebSearch: !!config?.enableWebSearch,
    enableDeepThinking: !!config?.enableDeepThinking,
    clientTimeZone,
  };

  const response = await fetchWithApiRetry(`/api/proxy/${encodeURIComponent(safeProvider)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "Unknown error");
    let message = errorText;
    try {
      const errorData = JSON.parse(errorText);
      message = errorData.error?.message || errorData.error || errorData.message || errorText;
    } catch {
      // Not JSON
    }
    throw new Error(`خطأ من المزود ${providerConfig.name} (${response.status}): ${message}`);
  }

  const data = await response.json();

  if (data.error) {
    throw new Error(`خطأ من المزود ${providerConfig.name}: ${data.error.message || JSON.stringify(data.error)}`);
  }

  if (!data.choices || data.choices.length === 0) {
    throw new Error(`استجابة غير متوقعة من المزود ${providerConfig.name}: لم يتم العثور على خيارات (choices).`);
  }

  const rawContent = data.choices[0].message?.content;
  if (rawContent === undefined || rawContent === null) {
    throw new Error(`استجابة غير متوقعة من المزود ${providerConfig.name}: محتوى الرسالة فارغ.`);
  }

  const nativeReasoning = typeof data.choices[0].message?.reasoning_content === 'string'
    ? data.choices[0].message.reasoning_content.trim()
    : typeof data.choices[0].message?.reasoning === 'string'
      ? data.choices[0].message.reasoning.trim()
      : '';
  const { content, thinking: tagThinking } = extractThinkTags(String(rawContent));
  const midadMeta = data._midadMeta || {};
  const combinedThinking = config?.enableDeepThinking
    ? (midadMeta.thinking || nativeReasoning || tagThinking || '').trim()
    : '';

  return {
    content: content || String(rawContent),
    model: data.model || model,
    thinking: combinedThinking || undefined,
    sources: config?.enableWebSearch && Array.isArray(midadMeta.sources) && midadMeta.sources.length > 0 ? midadMeta.sources : undefined,
    searchQueries: config?.enableWebSearch && Array.isArray(midadMeta.searchQueries) && midadMeta.searchQueries.length > 0 ? midadMeta.searchQueries : undefined,
  };
};

export const callAIStream = async (
  provider: AIProviderKey,
  messages: AIMessage[],
  customModel?: string,
  config?: AIConfig,
  onChunk?: (chunk: string) => void,
  onMeta?: (meta: { thinking?: string; sources?: WebSource[]; searchQueries?: string[]; model?: string }) => void
): Promise<AIResponse> => {
  const safeProvider: AIProviderKey = (provider && AI_PROVIDERS[provider]) ? provider : 'gemini';
  if (safeProvider !== 'gemini') {
    const result = await callAI(safeProvider, messages, customModel, config);
    if (onMeta && (result.thinking || result.sources || result.searchQueries || result.model)) {
      onMeta({
        thinking: config?.enableDeepThinking ? result.thinking : undefined,
        sources: config?.enableWebSearch ? result.sources : undefined,
        searchQueries: config?.enableWebSearch ? result.searchQueries : undefined,
        model: result.model,
      });
    }
    if (result.content && onChunk) {
      onChunk(result.content);
    }
    return result;
  }

  const providerConfig = AI_PROVIDERS.gemini;
  const model = sanitizeGeminiModel(customModel || providerConfig.defaultModel, 'text');
  const apiKey = getApiKey('gemini');

  const normalizedMessages = normalizeConversationMessages(messages);
  const clientTimeZone = config?.timeZone || getClientTimeZone();

  const fallbackToNonStreamingGemini = async (): Promise<AIResponse> => {
    const result = await callAI('gemini', normalizedMessages, model, config);
    if (onMeta && (result.thinking || result.sources || result.searchQueries || result.model)) {
      onMeta({
        thinking: config?.enableDeepThinking ? result.thinking : undefined,
        sources: config?.enableWebSearch ? result.sources : undefined,
        searchQueries: config?.enableWebSearch ? result.searchQueries : undefined,
        model: result.model,
      });
    }
    if (result.content && onChunk) {
      onChunk(result.content);
    }
    return result;
  };

  let response: Response;
  try {
    response = await fetchWithApiRetry('/api/gemini/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, model, messages: normalizedMessages, config, clientTimeZone })
    });
  } catch {
    return await fallbackToNonStreamingGemini();
  }

  if (!response.ok) {
    if (RETRYABLE_API_STATUSES.has(response.status)) {
      return await fallbackToNonStreamingGemini();
    }
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || response.statusText || "Failed to connect to stream");
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No reader available");

  const decoder = new TextDecoder();
  let buffer = '';
  let fullContent = '';
  let fullThinking = '';
  let collectedSources: WebSource[] | undefined;
  let collectedQueries: string[] | undefined;
  let finalModel = model;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n\n')) >= 0) {
      const sseMessage = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 2);

      if (sseMessage.startsWith('data: ')) {
        const dataStr = sseMessage.slice(6);
        if (dataStr === '[DONE]') {
          return {
            content: fullContent,
            model: finalModel,
            thinking: config?.enableDeepThinking ? (fullThinking || undefined) : undefined,
            sources: config?.enableWebSearch ? collectedSources : undefined,
            searchQueries: config?.enableWebSearch ? collectedQueries : undefined,
          };
        }

        let data: any;
        try {
          data = JSON.parse(dataStr);
        } catch {
          continue;
        }

        if (data.error) {
          throw new Error(data.error);
        }
        if (data.thinking && config?.enableDeepThinking) {
          fullThinking += data.thinking;
          onMeta?.({ thinking: fullThinking });
        }
        if (data.text) {
          fullContent += data.text;
          onChunk?.(data.text);
        }
        if (data.model) {
          finalModel = data.model;
          onMeta?.({ model: finalModel });
        }
        if (config?.enableWebSearch && Array.isArray(data.sources) && data.sources.length > 0) {
          collectedSources = data.sources;
          if (Array.isArray(data.searchQueries) && data.searchQueries.length > 0) {
            collectedQueries = data.searchQueries;
          }
          onMeta?.({ sources: collectedSources, searchQueries: collectedQueries, model: finalModel });
        } else if (config?.enableWebSearch && Array.isArray(data.searchQueries) && data.searchQueries.length > 0) {
          collectedQueries = data.searchQueries;
          onMeta?.({ searchQueries: collectedQueries, model: finalModel });
        }
      }
    }
  }

  if (!fullContent.trim()) {
    return await fallbackToNonStreamingGemini();
  }

  return {
    content: fullContent,
    model: finalModel,
    thinking: config?.enableDeepThinking ? (fullThinking || undefined) : undefined,
    sources: config?.enableWebSearch ? collectedSources : undefined,
    searchQueries: config?.enableWebSearch ? collectedQueries : undefined,
  };
};

function splitTextIntoChunks(text: string, maxLength: number = 500): string[] {
  const chunks: string[] = [];
  let currentChunk = '';

  // Clean the text from markdown formatting that might confuse TTS
  const cleanText = text.replace(/[*_~`#]/g, '');
  
  // Split by sentences or newlines
  const sentences = cleanText.split(/(?<=[.?!؟\n])\s+/);

  for (const sentence of sentences) {
    if (!sentence.trim()) continue;
    
    if ((currentChunk + ' ' + sentence).length <= maxLength) {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    } else {
      if (currentChunk) chunks.push(currentChunk);
      
      // If a single sentence is longer than maxLength, split it by words
      if (sentence.length > maxLength) {
        const words = sentence.split(' ');
        let tempChunk = '';
        for (const word of words) {
          if ((tempChunk + ' ' + word).length <= maxLength) {
            tempChunk += (tempChunk ? ' ' : '') + word;
          } else {
            if (tempChunk) chunks.push(tempChunk);
            tempChunk = word;
          }
        }
        currentChunk = tempChunk;
      } else {
        currentChunk = sentence;
      }
    }
  }
  if (currentChunk) chunks.push(currentChunk);
  
  return chunks;
}

export const generateRecitationStream = async function* (text: string, voiceName: string) {
  const chunks = splitTextIntoChunks(text, 5000);

  const foundVoice = VOICES.find(v => v.id === voiceName);
  const actualVoiceName = foundVoice ? foundVoice.baseVoice : voiceName;
  const selectedTtsModel = sanitizeGeminiModel(safeLocalStorageGet('ai_tts_model'), 'tts');

  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i].trim();
    if (!chunkText) continue;

    const response = await fetch('/api/gemini/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: getApiKey('gemini'),
        model: selectedTtsModel,
        text: chunkText,
        voiceName: actualVoiceName
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || response.statusText || "فشل توليد الصوت");
    }

    const data = await response.json();
    if (!data.audioData) {
      throw new Error("لم يتم استلام بيانات صوتية من النموذج");
    }

    const audioData = data.audioData;
    const mimeType = data.mimeType || 'audio/wav';

    const bytes = safeBase64ToUint8Array(audioData);
    const len = bytes.length;

    const hasWavHeader = len >= 4 &&
                         bytes[0] === 0x52 &&
                         bytes[1] === 0x49 &&
                         bytes[2] === 0x46 &&
                         bytes[3] === 0x46;

    let finalBase64 = audioData;
    let finalMimeType = mimeType;

    if (!hasWavHeader) {
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      view.setUint32(0, 0x52494646, false);
      view.setUint32(4, 36 + len, true);
      view.setUint32(8, 0x57415645, false);
      view.setUint32(12, 0x666d7420, false);
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, 24000, true);
      view.setUint32(28, 24000 * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      view.setUint32(36, 0x64617461, false);
      view.setUint32(40, len, true);

      const combined = new Uint8Array(44 + len);
      combined.set(new Uint8Array(wavHeader), 0);
      combined.set(bytes, 44);

      let binary = '';
      const chunkSize = 8192;
      for (let j = 0; j < combined.length; j += chunkSize) {
        binary += String.fromCharCode.apply(null, Array.from(combined.slice(j, j + chunkSize)));
      }
      finalBase64 = btoa(binary);
      finalMimeType = 'audio/wav';
    }

    yield {
      data: finalBase64,
      pcmData: audioData,
      mimeType: finalMimeType,
      model: data.model || selectedTtsModel,
      chunkIndex: i,
      totalChunks: chunks.length
    };
  }
};

export const generateRecitation = async (text: string, voiceName: string) => {
  const foundVoice = VOICES.find(v => v.id === voiceName);
  const actualVoiceName = foundVoice ? foundVoice.baseVoice : voiceName;
  const chunks = splitTextIntoChunks(text, 5000);
  const selectedTtsModel = sanitizeGeminiModel(safeLocalStorageGet('ai_tts_model'), 'tts');

  let combinedPcmBytes = new Uint8Array(0);
  let finalMimeType = 'audio/wav';

  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i].trim();
    if (!chunkText) continue;

    const response = await fetch('/api/gemini/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: getApiKey('gemini'),
        model: selectedTtsModel,
        text: chunkText,
        voiceName: actualVoiceName
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || response.statusText || "فشل توليد الصوت");
    }

    const data = await response.json();
    if (!data.audioData) {
      throw new Error("لم يتم استلام بيانات صوتية من النموذج");
    }

    const audioData = data.audioData;
    const mimeType = data.mimeType || 'audio/wav';

    const bytes = safeBase64ToUint8Array(audioData);
    const len = bytes.length;

    if (i === 0) finalMimeType = mimeType;

    const hasWavHeader = len >= 44 &&
                         bytes[0] === 0x52 &&
                         bytes[1] === 0x49 &&
                         bytes[2] === 0x46 &&
                         bytes[3] === 0x46;

    const pcmBytes = hasWavHeader ? bytes.slice(44) : bytes;

    const newCombined = new Uint8Array(combinedPcmBytes.length + pcmBytes.length);
    newCombined.set(combinedPcmBytes, 0);
    newCombined.set(pcmBytes, combinedPcmBytes.length);
    combinedPcmBytes = newCombined;
  }

  if (combinedPcmBytes.length === 0) {
    return null;
  }

  console.log("AI Recitation generated successfully for all chunks.");

  // Add WAV header to the combined PCM bytes
  let finalAudioData = '';
  if (finalMimeType && typeof finalMimeType === 'string' && (finalMimeType.includes('pcm') || !finalMimeType.includes('mpeg'))) {
    try {
      const len = combinedPcmBytes.length;
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      
      /* RIFF identifier */
      view.setUint32(0, 0x52494646, false);
      /* file length */
      view.setUint32(4, 36 + len, true);
      /* RIFF type */
      view.setUint32(8, 0x57415645, false);
      /* format chunk identifier */
      view.setUint32(12, 0x666d7420, false);
      /* format chunk length */
      view.setUint32(16, 16, true);
      /* sample format (raw) */
      view.setUint16(20, 1, true);
      /* channel count */
      view.setUint16(22, 1, true);
      /* sample rate */
      view.setUint32(24, 24000, true);
      /* byte rate (sample rate * block align) */
      view.setUint32(28, 24000 * 2, true);
      /* block align (channel count * bytes per sample) */
      view.setUint16(32, 2, true);
      /* bits per sample */
      view.setUint16(34, 16, true);
      /* data chunk identifier */
      view.setUint32(36, 0x64617461, false);
      /* data chunk length */
      view.setUint32(40, len, true);
      
      const combined = new Uint8Array(44 + len);
      combined.set(new Uint8Array(wavHeader), 0);
      combined.set(combinedPcmBytes, 44);
      
      // Convert back to base64 in chunks to avoid call stack size exceeded
      let binary = '';
      const chunk_size = 0x8000;
      for (let i = 0; i < combined.length; i += chunk_size) {
        binary += String.fromCharCode.apply(null, Array.from(combined.subarray(i, i + chunk_size)));
      }
      finalAudioData = btoa(binary);
      finalMimeType = 'audio/wav';
    } catch (e) {
      console.error("Error adding WAV header:", e);
      // Fallback to raw base64 if header fails
      let binary = '';
      const chunk_size = 0x8000;
      for (let i = 0; i < combinedPcmBytes.length; i += chunk_size) {
        binary += String.fromCharCode.apply(null, Array.from(combinedPcmBytes.subarray(i, i + chunk_size)));
      }
      finalAudioData = btoa(binary);
    }
  } else {
    // If it's not PCM (e.g., mp3), we can't just concatenate bytes easily without decoding.
    // But Gemini TTS currently returns PCM. If it returns something else, this might produce invalid audio.
    let binary = '';
    const chunk_size = 0x8000;
    for (let i = 0; i < combinedPcmBytes.length; i += chunk_size) {
      binary += String.fromCharCode.apply(null, Array.from(combinedPcmBytes.subarray(i, i + chunk_size)));
    }
    finalAudioData = btoa(binary);
  }

  return {
    data: finalAudioData,
    mimeType: finalMimeType
  };
};

export const transcribeAudio = async (
  base64Audio: string,
  mimeType: string
): Promise<string> => {
  try {
    const response = await fetch('/api/gemini/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        apiKey: getApiKey('gemini'),
        base64Audio,
        mimeType
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || response.statusText);
    }

    const data = await response.json();
    return data.text?.trim() || "";
  } catch (error) {
    console.warn('Audio transcription error:', error);
    throw error;
  }
};
