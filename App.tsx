import React, { useState, useEffect, useMemo } from 'react';
import Navigation from './components/Navigation';
import TopicCard from './components/TopicCard';
import LessonView from './components/LessonView';
import FullGuideView from './components/FullGuideView';
import { ViewState, Topic, Lesson, UserRole } from './types';
import { TOPICS, APP_TITLE, APP_SUBTITLE } from './constants';
import { ArrowLeft, CheckCircle, ImageOff, Search, X, BookOpen } from 'lucide-react';

const stripHtml = (html: string): string => {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
};

const normalizeText = (text: string): string => {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

const getSearchSnippet = (plainText: string, keywords: string[]): string => {
  if (!plainText) return '';
  const normalizedPlain = normalizeText(plainText);
  let matchIndex = -1;

  for (const kw of keywords) {
    const idx = normalizedPlain.indexOf(kw);
    if (idx !== -1) {
      matchIndex = idx;
      break;
    }
  }

  if (matchIndex === -1) {
    return plainText.length > 140 ? `${plainText.slice(0, 140).trim()}...` : plainText;
  }

  const start = Math.max(0, matchIndex - 50);
  const end = Math.min(plainText.length, matchIndex + 110);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < plainText.length ? '...' : '';
  return `${prefix}${plainText.slice(start, end).trim()}${suffix}`;
};

function App() {
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.HOME);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [cameFromSearch, setCameFromSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [imgErrors, setImgErrors] = useState<Set<string>>(new Set());

  // User Role State
  const [userRole, setUserRole] = useState<UserRole | null>(() => {
    const saved = localStorage.getItem('userRole');
    return saved ? (saved as UserRole) : null;
  });

  // Lesson Completion State
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('completedLessons');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  useEffect(() => {
    if (userRole) {
      localStorage.setItem('userRole', userRole);
    } else {
      localStorage.removeItem('userRole');
    }
  }, [userRole]);

  useEffect(() => {
    localStorage.setItem('completedLessons', JSON.stringify(Array.from(completedLessons)));
  }, [completedLessons]);

  const trimmedQuery = searchQuery.trim();

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const keywords = normalizeText(trimmedQuery).split(/\s+/).filter(Boolean);
    if (keywords.length === 0) return [];

    const results: Array<{
      lesson: Lesson;
      topic: Topic;
      snippet: string;
      score: number;
    }> = [];

    for (const topic of TOPICS) {
      const normalizedTopicTitle = normalizeText(topic.title);
      for (const lesson of topic.lessons) {
        const plainContent = stripHtml(lesson.content);
        const scenariosText = (lesson.scenarios || [])
          .map(s => `${s.situation} ${s.action} ${s.explanation}`)
          .join(' ');

        const normalizedLessonTitle = normalizeText(lesson.title);
        const normalizedCombined = normalizeText(
          `${lesson.title} ${topic.title} ${plainContent} ${scenariosText}`
        );

        const matchesAll = keywords.every(kw => normalizedCombined.includes(kw));
        if (!matchesAll) continue;

        let score = 0;
        for (const kw of keywords) {
          if (normalizedLessonTitle.includes(kw)) score += 3;
          if (normalizedTopicTitle.includes(kw)) score += 1;
        }

        const snippetSource = plainContent || scenariosText;
        results.push({
          lesson,
          topic,
          snippet: getSearchSnippet(snippetSource, keywords),
          score,
        });
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }, [trimmedQuery]);

  const handleTopicClick = (topic: Topic) => {
    setSelectedTopic(topic);
    setCameFromSearch(false);
    setCurrentView(ViewState.TOPIC);
  };

  const handleLessonClick = (lesson: Lesson) => {
    setSelectedLesson(lesson);
    setCameFromSearch(false);
    setCurrentView(ViewState.LESSON);
  };

  const handleSearchLessonClick = (lesson: Lesson, topic: Topic) => {
    setSelectedTopic(topic);
    setSelectedLesson(lesson);
    setCameFromSearch(true);
    setCurrentView(ViewState.LESSON);
  };

  const handleBackToTopics = () => {
    setSelectedTopic(null);
    setCameFromSearch(false);
    setCurrentView(ViewState.HOME);
  };

  const handleBackToLessons = () => {
    setSelectedLesson(null);
    if (cameFromSearch) {
      setSelectedTopic(null);
      setCameFromSearch(false);
      setCurrentView(ViewState.HOME);
    } else {
      setCurrentView(ViewState.TOPIC);
    }
  };

  const handleNavChange = (view: ViewState) => {
    setCurrentView(view);
    if (view === ViewState.HOME) setSelectedTopic(null);
    setSelectedLesson(null);
    setCameFromSearch(false);
  };

  const toggleLessonComplete = (lessonId: string) => {
    setCompletedLessons(prev => {
      const newSet = new Set(prev);
      if (newSet.has(lessonId)) {
        newSet.delete(lessonId);
      } else {
        newSet.add(lessonId);
      }
      return newSet;
    });
  };

  const handleImageError = (id: string) => {
    setImgErrors(prev => new Set(prev).add(id));
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300">
      <Navigation currentView={currentView} onChangeView={handleNavChange} />

      <main className="flex-1 overflow-y-auto h-screen p-4 md:p-8 pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto">
          
          {/* Header */}
          <header className="mb-10 text-center md:text-left flex flex-col md:flex-row items-center md:items-start gap-4">
             <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900 rounded-xl flex items-center justify-center shadow-sm border border-primary-200 dark:border-primary-800 text-primary-600 dark:text-primary-300">
               <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>
                  <path d="M8 7h6"/>
                  <path d="M8 11h8"/>
               </svg>
             </div>
             <div>
               <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary-800 dark:text-primary-400 mb-2">
                 {APP_TITLE}
               </h2>
               <p className="text-gray-500 dark:text-gray-400 font-light text-lg">{APP_SUBTITLE}</p>
             </div>
          </header>

          {/* Content Area */}
          <div className="animate-fade-in-up">
            
            {/* HOME VIEW: Search + List of Topics */}
            {currentView === ViewState.HOME && (
              <div>
                {/* Search Bar */}
                <div className="mb-8">
                  <div className="relative">
                    <Search className="w-5 h-5 text-gray-400 dark:text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Ieškoti pamokų pagal raktinius žodžius (pvz., pasisveikinimas, apranga, stalas)..."
                      aria-label="Ieškoti pamokų pagal raktinius žodžius"
                      className="w-full pl-12 pr-11 py-3.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Išvalyti paiešką"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Search Results or Topics Grid */}
                {trimmedQuery ? (
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xl font-serif font-bold text-gray-900 dark:text-white pl-3 border-l-4 border-primary-500">
                        Paieškos rezultatai ({searchResults.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline"
                      >
                        Rodyti visas temas
                      </button>
                    </div>

                    {searchResults.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {searchResults.map(({ lesson, topic, snippet }) => {
                          const isCompleted = completedLessons.has(lesson.id);
                          const hasError = imgErrors.has(lesson.id);
                          return (
                            <div
                              key={lesson.id}
                              onClick={() => handleSearchLessonClick(lesson, topic)}
                              className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border overflow-hidden flex flex-col relative ${
                                isCompleted
                                  ? 'border-green-200 dark:border-green-800'
                                  : 'border-gray-100 dark:border-slate-700 hover:border-primary-200 dark:hover:border-primary-700'
                              }`}
                            >
                              {isCompleted && (
                                <div className="absolute top-3 right-3 bg-white dark:bg-slate-700 rounded-full p-1 shadow-md z-10">
                                  <CheckCircle className="w-5 h-5 text-green-500" />
                                </div>
                              )}
                              <div className="h-36 w-full overflow-hidden bg-gray-100 dark:bg-slate-700 relative">
                                {lesson.imageUrl && !hasError ? (
                                  <img
                                    src={lesson.imageUrl}
                                    alt={lesson.title}
                                    onError={() => handleImageError(lesson.id)}
                                    className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-primary-50 dark:bg-slate-700">
                                    <ImageOff className="w-8 h-8 text-primary-200 dark:text-slate-500" />
                                  </div>
                                )}
                                <div className="absolute bottom-2 left-3">
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-white/90 dark:bg-slate-900/85 text-primary-800 dark:text-primary-300 shadow-sm backdrop-blur-sm">
                                    <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                                    {topic.title}
                                  </span>
                                </div>
                              </div>
                              <div className="p-5 flex-1 flex flex-col justify-between">
                                <div>
                                  <h4 className="text-lg font-bold text-gray-800 dark:text-white mb-2">
                                    {lesson.title}
                                  </h4>
                                  {snippet && (
                                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-3 mb-3">
                                      {snippet}
                                    </p>
                                  )}
                                </div>
                                <p className="text-primary-600 dark:text-primary-400 text-sm font-medium">
                                  Skaityti pamoką &rarr;
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 p-10 text-center shadow-sm">
                        <Search className="w-10 h-10 text-gray-300 dark:text-slate-600 mx-auto mb-3" />
                        <h4 className="text-lg font-serif font-bold text-gray-800 dark:text-white mb-1">
                          Pamokų nerasta
                        </h4>
                        <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">
                          Pagal užklausą „{trimmedQuery}“ nepavyko rasti atitinkančių pamokų. Pabandykite kitus raktinius žodžius.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 transition-colors"
                        >
                          Išvalyti paiešką
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {TOPICS.map((topic) => (
                      <TopicCard 
                        key={topic.id} 
                        topic={topic} 
                        completedLessons={completedLessons}
                        onClick={() => handleTopicClick(topic)} 
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TOPIC VIEW: List of Lessons in a Topic */}
            {currentView === ViewState.TOPIC && selectedTopic && (
              <div>
                <button 
                  onClick={handleBackToTopics}
                  className="flex items-center text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 mb-6 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 mr-2" />
                  Grįžti į temas
                </button>
                
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-2xl font-serif font-bold text-gray-900 dark:text-white pl-2 border-l-4 border-primary-500">
                    {selectedTopic.title}
                  </h3>
                  <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                    {selectedTopic.lessons.filter(l => completedLessons.has(l.id)).length} / {selectedTopic.lessons.length} baigta
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {selectedTopic.lessons.map((lesson) => {
                    const isCompleted = completedLessons.has(lesson.id);
                    const hasError = imgErrors.has(lesson.id);
                    return (
                      <div 
                        key={lesson.id}
                        onClick={() => handleLessonClick(lesson)}
                        className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border overflow-hidden flex flex-col relative ${isCompleted ? 'border-green-200 dark:border-green-800' : 'border-gray-100 dark:border-slate-700'}`}
                      >
                        {isCompleted && (
                          <div className="absolute top-2 right-2 bg-white dark:bg-slate-700 rounded-full p-1 shadow-md z-10">
                            <CheckCircle className="w-5 h-5 text-green-500" />
                          </div>
                        )}
                        <div className="h-40 w-full overflow-hidden bg-gray-100 dark:bg-slate-700 relative">
                          {!hasError ? (
                            <img 
                              src={lesson.imageUrl} 
                              alt={lesson.title}
                              onError={() => handleImageError(lesson.id)}
                              className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-primary-50 dark:bg-slate-700">
                              <ImageOff className="w-8 h-8 text-primary-200 dark:text-slate-500" />
                            </div>
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-center">
                          <h4 className="text-lg font-bold text-gray-800 dark:text-white mb-2">{lesson.title}</h4>
                          <p className="text-primary-600 dark:text-primary-400 text-sm font-medium">Skaityti toliau &rarr;</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LESSON VIEW: Specific Lesson Content */}
            {currentView === ViewState.LESSON && selectedLesson && (
              <LessonView 
                lesson={selectedLesson} 
                onBack={handleBackToLessons}
                isCompleted={completedLessons.has(selectedLesson.id)}
                onToggleComplete={() => toggleLessonComplete(selectedLesson.id)}
                onSelectLesson={(lesson) => setSelectedLesson(lesson)}
                userRole={userRole}
              />
            )}

            {/* FULL GUIDE VIEW */}
            {currentView === ViewState.FULL_GUIDE && (
              <FullGuideView />
            )}

          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
