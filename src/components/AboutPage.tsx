import React from 'react';
import { ArrowRight, Compass, Eye, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AboutPage: React.FC = () => {
  const { language, setActivePage, isSiteMaximized } = useApp();
  const hi = language === 'hi';

  const capabilities = [
    {
      num: '01',
      title: hi ? 'लाइव बस ट्रैकिंग' : 'Live Bus Tracking',
      desc: hi ? 'उपलब्ध बसों के स्थान अपडेट देखें।' : 'View available bus location updates on an interactive map.',
    },
    {
      num: '02',
      title: hi ? 'मार्ग की जानकारी' : 'Route Information',
      desc: hi ? 'बस मार्ग और महत्वपूर्ण स्टॉप खोजें।' : 'Find city bus routes and intermediate stop locations.',
    },
    {
      num: '03',
      title: hi ? 'अनुमानित आगमन समय' : 'Estimated Arrival Time',
      desc: hi ? 'बस के संभावित आगमन समय का अनुमान पाएँ।' : 'Get an estimate of when a bus will arrive at your stop.',
    },
    {
      num: '04',
      title: hi ? 'चालक प्लेटफ़ॉर्म' : 'Driver Platform',
      desc: hi ? 'चालकों को यात्रा व स्थान साझा करने का माध्यम।' : 'Give drivers a direct way to share trip and GPS updates.',
    },
    {
      num: '05',
      title: hi ? 'संचालक डैशबोर्ड' : 'Operator Dashboard',
      desc: hi ? 'संचालकों को बसें, मार्ग और समय-सारणी प्रबंधन।' : 'Help operators manage buses, drivers, and route schedules.',
    },
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950">
      {/* About Hero */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-gradient-to-br from-[#f8fbff] to-[#edf4ff] dark:from-[#0e1726] dark:to-[#132136] py-16 lg:py-20">
        <div
          className={`mx-auto px-6 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center transition-all duration-200 ${
            isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
          }`}
        >
          <div className="space-y-5">
            <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
              {hi ? 'हमारे बारे में' : 'About Us'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#092766] dark:text-white leading-[1.1] text-balance">
              {hi
                ? 'बस यात्रा को अधिक स्मार्ट, आसान और भरोसेमंद बनाना।'
                : 'Making Bus Travel Smarter, Easier and More Reliable.'}
            </h1>
            <p className="text-base sm:text-lg text-slate-700 dark:text-slate-200 leading-relaxed">
              {hi
                ? 'Where Is My Bus एक परिवहन-प्रौद्योगिकी पहल है, जिसका उद्देश्य बस यात्रा को सभी के लिए आसान, बेहतर और अधिक सुविधाजनक बनाना है।'
                : 'Where Is My Bus is a transportation technology initiative focused on making everyday bus travel easier, clearer, and more dependable.'}
            </p>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {hi
                ? 'हम एक सरल डिजिटल प्लेटफ़ॉर्म बना रहे हैं जो यात्रियों, चालकों और संचालकों को मार्ग की जानकारी, बस के स्थान और अनुमानित आगमन समय से जोड़ता है।'
                : 'We are building a unified digital platform that connects passengers, drivers, and operators around clear route maps, live bus positions, and arrival estimates.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setActivePage('services')}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b] text-sm font-bold transition-colors"
              >
                <span>{hi ? 'हमारी सेवाएँ देखें' : 'Explore our services'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-28 h-28 rounded-2xl overflow-hidden bg-white border border-slate-200 dark:border-slate-700 p-2 flex items-center justify-center">
              <img
                src="/assets/aistudio/logo.png_37446751.png"
                alt="Where Is My Bus"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="text-lg font-bold text-[#092766] dark:text-white">Where Is My Bus</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {hi ? 'राँची · एक वास्तविक अनुभव' : 'Ranchi · A Real-Life Observation'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Story */}
      <section
        className={`mx-auto px-6 py-16 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 items-center transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        <div className="space-y-4">
          <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
            {hi ? 'हमारी कहानी' : 'Our Story'}
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#092766] dark:text-white text-balance">
            {hi ? 'शुरुआत एक जानी-पहचानी समस्या से हुई।' : 'It began with a familiar question.'}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {hi
              ? 'राँची में किया गया एक अनुभव रोज़मर्रा की बस यात्रा को बेहतर बनाने के हमारे साझा प्रयास की शुरुआत बना।'
              : 'An everyday observation in Ranchi became the starting point for a shared effort to improve public bus travel.'}
          </p>
        </div>

        <div className="p-7 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            {hi
              ? 'Where Is My Bus का विचार राँची की एक यात्रा के दौरान आया। हमने देखा कि यात्रियों को बस का स्थान जानने, उसका मार्ग समझने और उसके पहुँचने का समय पता करने में कठिनाई होती है।'
              : 'The idea for Where Is My Bus began during a visit to Ranchi. We saw passengers struggling to find a bus’s location, understand its route, or know when it might arrive.'}
          </p>
          <p>
            {hi
              ? 'यह अनिश्चितता उन कई लोगों के लिए जानी-पहचानी है जो रोज़ बस से यात्रा करते हैं। समस्या पर केवल चर्चा करने के बजाय, हमने मिलकर एक डिजिटल समाधान बनाने का निर्णय लिया।'
              : 'That uncertainty is familiar to millions of people who rely on buses every day. Rather than stop at discussing the problem, we decided to work together on a clear digital solution.'}
          </p>
          <p className="font-bold text-[#092766] dark:text-white">
            {hi ? 'यहीं से Where Is My Bus की शुरुआत हुई।' : 'That is how Where Is My Bus began.'}
          </p>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16">
        <div
          className={`mx-auto px-6 space-y-10 transition-all duration-200 ${
            isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
          }`}
        >
          <div className="text-center max-w-xl mx-auto space-y-2">
            <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
              {hi ? 'हमारा मार्गदर्शन' : 'What Guides Us'}
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#092766] dark:text-white">
              {hi ? 'स्पष्ट उद्देश्य पर आधारित।' : 'Built around a clear purpose.'}
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
                {hi ? 'हमारा मिशन' : 'Our Mission'}
              </p>
              <h3 className="text-xl font-bold text-[#092766] dark:text-white">
                {hi ? 'जानकारी तक पहुँच आसान बनाना।' : 'Make information easier to access.'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {hi
                  ? 'एक सरल और सुलभ डिजिटल प्लेटफ़ॉर्म पर उपयोगी जानकारी देकर बस परिवहन को अधिक पारदर्शी और सुविधाजनक बनाना।'
                  : 'Make bus transportation more transparent and convenient with useful route and arrival information on an accessible platform.'}
              </p>
            </div>

            <div className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Eye className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold tracking-wider text-emerald-700 dark:text-emerald-400 uppercase">
                {hi ? 'हमारी परिकल्पना' : 'Our Vision'}
              </p>
              <h3 className="text-xl font-bold text-[#092766] dark:text-white">
                {hi ? 'अधिक शहरों और यात्राओं को जोड़ना।' : 'Connect more cities and journeys.'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {hi
                  ? 'एक भरोसेमंद बस-जानकारी प्लेटफ़ॉर्म बनाना जिससे विभिन्न शहरों के यात्री आसानी से मार्ग, स्थान अपडेट और यात्रा का विवरण पा सकें।'
                  : 'Build a reliable transit-information platform that helps passengers across cities view routes, stop updates, and live bus positions with confidence.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section
        className={`mx-auto px-6 py-16 space-y-8 transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        <div className="text-center max-w-xl mx-auto space-y-2">
          <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
            {hi ? 'हम क्या उपलब्ध कराते हैं' : 'What We Provide'}
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#092766] dark:text-white">
            {hi ? 'पूरी यात्रा के लिए उपयोगी जानकारी।' : 'Useful information for the whole journey.'}
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {capabilities.map((cap) => (
            <div
              key={cap.num}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <span className="inline-block font-mono-tabular text-xs font-bold text-[#1769df] dark:text-[#79aaff]">
                {cap.num}
              </span>
              <h3 className="text-sm font-bold text-[#092766] dark:text-white">{cap.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{cap.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Founders Section */}
      <section className="bg-[#092766] dark:bg-[#070f20] text-white py-16">
        <div
          className={`mx-auto px-6 space-y-10 transition-all duration-200 ${
            isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
          }`}
        >
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <p className="text-xs font-bold tracking-wider text-[#b7df78] uppercase">
              {hi ? 'संस्थापकों से मिलें' : 'Meet The Founders'}
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              {hi ? 'दो संस्थापक। एक साझा दृष्टि।' : 'Two Founders. One shared vision.'}
            </h2>
            <p className="text-sm text-slate-300">
              {hi
                ? 'हम टीमवर्क, समान ज़िम्मेदारी और साझा प्रयासों से कुछ सार्थक बनाने में विश्वास करते हैं।'
                : 'We believe in teamwork, equal responsibility, and building something meaningful through combined effort.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <article className="p-7 rounded-2xl border border-white/15 bg-white/5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-[#9ed14a] text-[#092766] font-bold text-xl flex items-center justify-center shrink-0">
                MK
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold tracking-wider text-[#b7df78] uppercase">
                  {hi ? 'संस्थापक' : 'Founder'}
                </div>
                <h3 className="text-2xl font-bold">MD Kamran</h3>
                <p className="text-xs text-slate-300 font-medium">Founder · Where Is My Bus</p>
                <p className="text-xs text-slate-300 leading-relaxed pt-1">
                  {hi
                    ? 'उत्पाद योजना, तकनीक, विकास और Where Is My Bus की प्रगति के लिए मिलकर कार्यरत।'
                    : 'Working together across product planning, technology, development, and the growth of Where Is My Bus.'}
                </p>
              </div>
            </article>

            <article className="p-7 rounded-2xl border border-white/15 bg-white/5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-[#79aaff] text-[#092766] font-bold text-xl flex items-center justify-center shrink-0">
                GD
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold tracking-wider text-[#b7df78] uppercase">
                  {hi ? 'संस्थापक' : 'Founder'}
                </div>
                <h3 className="text-2xl font-bold">Gaurav Das</h3>
                <p className="text-xs text-slate-300 font-medium">Founder · Where Is My Bus</p>
                <p className="text-xs text-slate-300 leading-relaxed pt-1">
                  {hi
                    ? 'उत्पाद योजना, तकनीक, विकास और Where Is My Bus की प्रगति के लिए मिलकर कार्यरत।'
                    : 'Working together across product planning, technology, development, and the growth of Where Is My Bus.'}
                </p>
              </div>
            </article>
          </div>

          <p className="text-center text-xs text-slate-300 font-medium">
            {hi
              ? 'समान ज़िम्मेदारी। समान प्रतिबद्धता। एक साझा मिशन।'
              : 'Equal responsibility. Equal commitment. One shared mission.'}
          </p>
        </div>
      </section>

      {/* Bottom CTA */}
      <section
        className={`mx-auto px-6 py-14 transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
              {hi ? 'हमारा लक्ष्य' : 'Our Goal'}
            </p>
            <h2 className="text-2xl font-bold text-[#092766] dark:text-white">
              {hi ? 'लोगों से शुरुआत करें। इसे लगातार बेहतर बनाएँ।' : 'Start with people. Keep making it better.'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {hi
                ? 'हमारा विश्वास है कि बेहतर जानकारी हर बस यात्रा को आसान बना सकती है।'
                : 'Better real-time information makes every daily bus journey smoother.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('map')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>{hi ? 'बस ट्रैक करें' : 'Track Buses'}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
