import React from 'react';
import { Bell, Bus, Clock, Compass, Navigation, Shield, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ServicesPage: React.FC = () => {
  const { language, setActivePage, isSiteMaximized } = useApp();
  const hi = language === 'hi';

  const services = [
    {
      num: '01',
      status: hi ? 'इंटरैक्टिव मानचित्र सक्रिय' : 'Interactive Map Active',
      icon: Compass,
      title: hi ? 'लाइव बस ट्रैकिंग' : 'Live Bus Tracking',
      summary: hi
        ? 'मानचित्र पर बसों की स्थिति, दिशा और अगले स्टॉप का समय आसानी से देखें।'
        : 'Follow available bus positions, movement direction, and real-time updates on the interactive map.',
      points: hi
        ? [
            'इंटरैक्टिव मानचित्र पर चलती बसों को देखें।',
            'किसी भी बस पर क्लिक कर गति और अगला स्टॉप जानें।',
            'रीयल-टाइम अपडेट समय देखें।',
            'फ़ॉलो मोड से बस के साथ मानचित्र केंद्रित रखें।',
          ]
        : [
            'Follow live moving buses directly on the city map.',
            'Tap any bus to inspect speed, load, and next stop.',
            'Track GPS trips shared by connected drivers.',
            'Use Follow Bus mode to keep the vehicle centered.',
          ],
    },
    {
      num: '02',
      status: hi ? 'राँची · टाटा · कोल्हान कॉरिडोर' : 'Ranchi · Tata · Kolhan Corridors',
      icon: Navigation,
      title: hi ? 'बस मार्ग की जानकारी' : 'Bus Route Information',
      summary: hi
        ? 'यात्रा शुरू करने से पहले मार्ग और सभी प्रमुख स्टॉप देखें।'
        : 'Inspect city bus corridors, intermediate stops, and service schedules before setting out.',
      points: hi
        ? [
            'सेवा में उपलब्ध सभी मार्ग देखें।',
            'मार्ग के महत्वपूर्ण स्टॉप और क्रम देखें।',
            'शुरुआती और अंतिम टर्मिनल की जानकारी पाएँ।',
            'एक ही स्थान पर पूरी यात्रा समझें।',
          ]
        : [
            'Browse color-coded routes across supported cities.',
            'See ordered stop pins and landmarks along each route.',
            'Check starting terminals, frequencies, and operating hours.',
            'Filter routes directly by clicking map polylines.',
          ],
    },
    {
      num: '03',
      status: hi ? 'लाइव गणना' : 'Live Estimation',
      icon: Clock,
      title: hi ? 'अनुमानित आगमन समय' : 'Estimated Arrival Time',
      summary: hi
        ? 'बस के स्थान और गति से अपने स्टॉप पर पहुँचने का अनुमान पाएँ।'
        : 'Check arrival countdowns at any stop pin to plan boarding without guesswork.',
      points: hi
        ? [
            'मानचित्र पर किसी भी स्टॉप पर क्लिक कर ETA देखें।',
            'जानें कि बस कितने स्टॉप दूर है।',
            'निर्धारित समय और किराए का अनुमान देखें।',
            'बेहतर यात्रा निर्णय लें।',
          ]
        : [
            'Tap any stop pin to view incoming buses and ETAs.',
            'See how many stops away each approaching bus is.',
            'Compare ride duration and estimated segment fares.',
            'Plan return journeys using instant stop swap.',
          ],
    },
    {
      num: '04',
      status: hi ? 'यात्री सुविधाएँ' : 'Passenger Tools',
      icon: Users,
      title: hi ? 'यात्री सेवाएँ' : 'Passenger Services',
      summary: hi
        ? 'सरल और तेज़ खोज से अपनी बस और स्टॉप की जानकारी पाएँ।'
        : 'A clear, accessible workflow to search stops, compare buses, and follow trips.',
      points: hi
        ? [
            'यहाँ से यहाँ तक स्टॉप के बीच बस खोजें।',
            'प्रमुख स्टॉप और उनके कोड पहचानें।',
            'अंग्रेज़ी और हिंदी दोनों भाषाओं में उपयोग करें।',
            'डार्क और लाइट थीम का चयन करें।',
          ]
        : [
            'Search point-to-point trips between any two stops.',
            'Inspect stop landmarks and approaching vehicle times.',
            'Switch seamlessly between English and Hindi.',
            'Use comfortably day or night with Light & Dark themes.',
          ],
    },
    {
      num: '05',
      status: hi ? 'चालक वर्कस्पेस' : 'Driver Workspace',
      icon: Bus,
      title: hi ? 'चालक सेवाएँ' : 'Driver Services',
      summary: hi
        ? 'चालकों के लिए यात्रा शुरू करने और GPS स्थान साझा करने का सरल वर्कस्पेस।'
        : 'A dedicated console helping drivers start trips and broadcast GPS position.',
      points: hi
        ? [
            'निर्धारित बस चुनें और यात्रा शुरू करें।',
            'ब्राउज़र अनुमति के साथ लाइव GPS चालू करें।',
            'चलती यात्रा की अवधि टाइमर पर देखें।',
            'यात्रा समाप्त होने पर लॉग सहेजें।',
          ]
        : [
            'Select assigned vehicle and start or end trips.',
            'Share device GPS location with explicit permission.',
            'Monitor active trip duration with live timer.',
            'Sync active trip status straight onto the passenger map.',
          ],
    },
    {
      num: '06',
      status: hi ? 'संचालक वर्कस्पेस' : 'Operator Workspace',
      icon: Shield,
      title: hi ? 'बस संचालक सेवाएँ' : 'Bus Operator Services',
      summary: hi
        ? 'बस कंपनियों को बेड़ा, चालक और समय-सारणी व्यवस्थित करने के डिजिटल टूल।'
        : 'Management tools helping operators organize buses, drivers, and route schedules.',
      points: hi
        ? [
            'कंपनी का नाम, बसें और चालक पंजीकृत करें।',
            'नई समय-सारणी जोड़ें, रोकें या हटाएँ।',
            'सक्रिय बसों को तुरंत मैप पर प्रदर्शित करें।',
            'ब्राउज़र में स्थानीय प्रोटोटाइप डेटा सहेजें।',
          ]
        : [
            'Register company profile, buses, and seat capacities.',
            'Maintain driver rosters and license records.',
            'Publish schedules that appear live on the passenger map.',
            'Toggle bus active status and pause or resume routes.',
          ],
    },
  ];

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-14 sm:py-20 flex-1">
      <div
        className={`mx-auto px-6 space-y-12 transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        <div className="max-w-3xl mx-auto text-center space-y-4">
          <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
            {hi ? 'हमारी सेवाएँ' : 'Our Services'}
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#092766] dark:text-white text-balance">
            {hi ? 'सबके लिए स्मार्ट परिवहन समाधान' : 'Smart Transportation Solutions for Everyone'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {hi
              ? 'Where Is My Bus यात्रियों, चालकों और बस संचालकों को एक ही डिजिटल प्लेटफ़ॉर्म पर जोड़कर बस यात्रा को अधिक व्यवस्थित और भरोसेमंद बनाता है।'
              : 'Where Is My Bus brings passengers, drivers, and bus operators onto one digital platform to make public transit clearer and easier to navigate.'}
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((srv) => {
            const Icon = srv.icon;
            return (
              <article
                key={srv.num}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
                    <span className="font-mono-tabular font-bold text-[#1769df] dark:text-[#79aaff]">
                      {srv.num}
                    </span>
                    <span>{srv.status}</span>
                  </div>

                  <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>

                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">{srv.title}</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {srv.summary}
                  </p>

                  <ul className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    {srv.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>

        {/* Planned Smart Notifications */}
        <article className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid md:grid-cols-[1fr_1.4fr] gap-6 items-center">
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="font-mono-tabular font-bold text-[#1769df] dark:text-[#79aaff]">07</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{hi ? 'नियोजित सेवा' : 'Planned Capability'}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                {hi ? 'स्मार्ट नोटिफ़िकेशन' : 'Smart Notifications'}
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {hi
                ? 'यात्रा के दौरान बस स्थिति, आगमन और मार्ग बदलाव के महत्वपूर्ण अलर्ट।'
                : 'Timely alerts for upcoming bus arrivals, schedule changes, and route status updates.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-8">
            <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-[#092766] dark:text-white">
                {hi ? 'लाइव मानचित्र अभी आज़माएँ' : 'Try the live interactive map right now'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {hi
                  ? 'राँची–टाटा, टाटा–चाईबासा और टाटा–सरायकेला मार्गों पर बसों व स्टॉप को ट्रैक करें।'
                  : 'Explore live buses and stops across Ranchi–Tata, Tata–Chaibasa, and Tata–Saraikela.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('map')}
              className="px-5 py-2.5 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {hi ? 'बस ट्रैक करें' : 'Track Buses'}
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
