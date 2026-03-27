/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, query, where, onSnapshot, doc, getDoc, setDoc, orderBy, limit, deleteDoc } from 'firebase/firestore';
import { auth, db, storage } from './firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Search, Upload as UploadIcon, Shield, LogOut, LogIn, MessageSquare, ThumbsUp, ThumbsDown, AlertTriangle, PlusCircle, X, User as UserIcon, Edit2, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
interface UserProfile {
  uid: string;
  nickname: string;
  role: 'admin' | 'user';
  isBanned: boolean;
}

interface Content {
  id: string;
  creatorName: string;
  source: string;
  howObtained: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  category: string;
  uploaderUid: string;
  uploaderNickname: string;
  isOfficial: boolean;
  votesPositive: number;
  votesNegative: number;
  createdAt: any;
}

interface Suggestion {
  id: string;
  creatorName: string;
  userUid: string;
  createdAt: any;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'announcement' | 'ad';
  createdAt: any;
}

interface Category {
  id: string;
  name: string;
}

// Components
const Navbar = ({ user, profile }: { user: FirebaseUser | null, profile: UserProfile | null }) => {
  const navigate = useNavigate();

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const userDoc = await getDoc(doc(db, 'users', result.user.uid));
      if (!userDoc.exists()) {
        const isAdmin = result.user.email === 'descuidos.info@gmail.com';
        await setDoc(doc(db, 'users', result.user.uid), {
          uid: result.user.uid,
          nickname: result.user.displayName || 'Usuario',
          role: isAdmin ? 'admin' : 'user',
          isBanned: false,
          createdAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => signOut(auth);

  return (
    <nav className="sticky top-0 z-50 bg-zinc-900/80 backdrop-blur-md border-b border-zinc-800 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link to="/" className="text-2xl font-bold bg-gradient-to-r from-pink-500 to-violet-600 bg-clip-text text-transparent">
          CreatorHub
        </Link>

        <div className="flex items-center gap-4">
          <Link to="/search" className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400" title="Buscar">
            <Search size={20} />
          </Link>
          {user ? (
            <>
              <Link to="/upload" className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400" title="Subir contenido">
                <UploadIcon size={20} />
              </Link>
              {profile?.role === 'admin' && (
                <Link to="/admin" className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400" title="Admin Panel">
                  <Shield size={20} />
                </Link>
              )}
              <Link to="/profile" className="flex items-center gap-2 px-3 py-1 bg-zinc-800 rounded-full border border-zinc-700 hover:bg-zinc-700 transition-colors">
                <span className="text-sm font-medium text-zinc-200">{profile?.nickname || user.displayName}</span>
                <UserIcon size={16} className="text-zinc-400" />
              </Link>
              <button onClick={handleLogout} className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400" title="Cerrar sesión">
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <button
              onClick={handleLogin}
              className="flex items-center gap-2 px-4 py-2 bg-pink-600 text-white rounded-full hover:bg-pink-700 transition-all shadow-sm"
            >
              <LogIn size={18} />
              <span className="font-medium">Entrar</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

const SuggestionOverlay = ({ user }: { user: FirebaseUser | null }) => {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [newSuggestion, setNewSuggestion] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'suggestions'), orderBy('createdAt', 'desc'), limit(5));
    return onSnapshot(q, (snapshot) => {
      setSuggestions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Suggestion)));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newSuggestion.trim()) return;
    try {
      await setDoc(doc(collection(db, 'suggestions')), {
        creatorName: newSuggestion,
        userUid: user.uid,
        createdAt: new Date().toISOString()
      });
      setNewSuggestion('');
      setShowForm(false);
    } catch (error) {
      console.error("Error adding suggestion", error);
    }
  };

  return (
    <div className="fixed bottom-0 right-8 z-40 w-64 pointer-events-none">
      <div className="relative h-[50vh] overflow-hidden">
        {suggestions.map((s, i) => (
          <motion.div
            key={s.id}
            initial={{ y: 400, opacity: 0 }}
            animate={{ 
              y: -100, 
              opacity: [0, 1, 1, 0],
            }}
            transition={{ 
              duration: 15, 
              repeat: Infinity, 
              delay: i * 3,
              ease: "linear"
            }}
            className="absolute bottom-0 left-0 right-0 bg-zinc-900/90 backdrop-blur-sm border border-zinc-800 p-3 rounded-xl shadow-lg mb-4 pointer-events-auto"
          >
            <p className="text-xs text-pink-500 font-bold uppercase tracking-wider mb-1">Sugerencia</p>
            <p className="text-sm font-medium text-zinc-200">{s.creatorName}</p>
          </motion.div>
        ))}
      </div>

      <div className="pointer-events-auto mt-4 mb-8 flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-pink-600 text-white p-3 rounded-full shadow-xl hover:scale-110 transition-transform"
          title="Sugerir creadora"
        >
          <PlusCircle size={24} />
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="absolute bottom-24 right-0 w-72 bg-zinc-900 border border-zinc-800 p-4 rounded-2xl shadow-2xl pointer-events-auto"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-zinc-100">Sugerir Creadora</h3>
              <button onClick={() => setShowForm(false)} className="text-zinc-500 hover:text-zinc-300">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Nombre de la creadora..."
                className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-500 mb-3"
                value={newSuggestion}
                onChange={(e) => setNewSuggestion(e.target.value)}
              />
              <button
                type="submit"
                disabled={!user}
                className="w-full bg-pink-600 text-white py-2 rounded-xl font-medium hover:bg-pink-700 disabled:opacity-50"
              >
                {user ? 'Enviar Sugerencia' : 'Inicia sesión para sugerir'}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Pages
const Home = ({ profile }: { profile: UserProfile | null }) => {
  const [contents, setContents] = useState<Content[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    // Fetch categories
    const catQ = query(collection(db, 'categories'), orderBy('name'));
    const unsubCat = onSnapshot(catQ, (snapshot) => {
      setCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category)));
    });

    // Fetch announcements
    const annQ = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(3));
    const unsubAnn = onSnapshot(annQ, (snapshot) => {
      setAnnouncements(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Announcement)));
    });

    // Fetch content
    const contQ = query(collection(db, 'contents'), orderBy('createdAt', 'desc'));
    const unsubCont = onSnapshot(contQ, (snapshot) => {
      setContents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Content)));
    });

    return () => {
      unsubCat();
      unsubAnn();
      unsubCont();
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Announcements */}
      {announcements.length > 0 && (
        <div className="mb-12 space-y-4">
          {announcements.map(ann => (
            <div 
              key={ann.id} 
              className={cn(
                "p-4 rounded-2xl border flex items-start gap-4",
                ann.type === 'ad' ? "bg-amber-950/30 border-amber-900/50" : "bg-blue-950/30 border-blue-900/50"
              )}
            >
              <div className={cn(
                "p-2 rounded-xl",
                ann.type === 'ad' ? "bg-amber-900 text-amber-200" : "bg-blue-900 text-blue-200"
              )}>
                {ann.type === 'ad' ? <PlusCircle size={20} /> : <Shield size={20} />}
              </div>
              <div>
                <h3 className="font-bold text-zinc-100">{ann.title}</h3>
                <p className="text-zinc-400 text-sm">{ann.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Categories Sections */}
      {categories.map(cat => {
        const catContents = contents.filter(c => c.category === cat.name);
        if (catContents.length === 0) return null;

        return (
          <section key={cat.id} className="mb-12">
            <h2 className="text-2xl font-bold mb-6 text-zinc-100 border-l-4 border-pink-600 pl-4">
              {cat.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {catContents.map(content => (
                <ContentCard key={content.id} content={content} profile={profile} />
              ))}
            </div>
          </section>
        );
      })}

      {contents.length === 0 && (
        <div className="text-center py-20">
          <p className="text-zinc-500 text-lg">No se encontró contenido disponible.</p>
        </div>
      )}
    </div>
  );
};

const SearchPage = ({ profile }: { profile: UserProfile | null }) => {
  const [contents, setContents] = useState<Content[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const contQ = query(collection(db, 'contents'), orderBy('createdAt', 'desc'));
    const unsubCont = onSnapshot(contQ, (snapshot) => {
      setContents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Content)));
    });
    return unsubCont;
  }, []);

  const filteredContents = search.trim() 
    ? contents.filter(c => c.creatorName.toLowerCase().includes(search.toLowerCase()))
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-12">
        <div className="relative max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={20} />
          <input
            type="text"
            placeholder="Escribe el nombre o apodo de una creadora..."
            className="w-full pl-12 pr-4 py-4 bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-2xl shadow-sm focus:outline-none focus:ring-2 focus:ring-pink-600 transition-all text-lg"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>
      </div>

      {search.trim() ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredContents.map(content => (
            <ContentCard key={content.id} content={content} profile={profile} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <p className="text-zinc-500 text-lg">Busca una creadora para ver su contenido.</p>
        </div>
      )}

      {search.trim() && filteredContents.length === 0 && (
        <div className="text-center py-20">
          <p className="text-zinc-500 text-lg">No se encontró contenido para "{search}".</p>
        </div>
      )}
    </div>
  );
};

interface ContentCardProps {
  content: Content;
  profile: UserProfile | null;
  key?: string;
}

const ContentCard = ({ content, profile }: ContentCardProps) => {
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const handleVote = async (type: 'pos' | 'neg') => {
    if (!profile || profile.isBanned) return;
    try {
      const docRef = doc(db, 'contents', content.id);
      await setDoc(docRef, {
        [type === 'pos' ? 'votesPositive' : 'votesNegative']: (content[type === 'pos' ? 'votesPositive' : 'votesNegative'] || 0) + 1
      }, { merge: true });
    } catch (error) {
      console.error("Vote failed", error);
    }
  };

  const handleReport = async () => {
    if (!profile || !reportReason.trim()) return;
    try {
      await setDoc(doc(collection(db, 'reports')), {
        contentId: content.id,
        reporterUid: profile.uid,
        reason: reportReason,
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      setShowReport(false);
      setReportReason('');
      alert("Reporte enviado.");
    } catch (error) {
      console.error("Report failed", error);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = content.mediaUrl;
    link.download = `creatorhub-${content.creatorName}-${content.id}`;
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all group"
    >
      <div className="relative aspect-[4/5] bg-zinc-800 overflow-hidden">
        {content.mediaType === 'image' ? (
          <img 
            src={content.mediaUrl} 
            alt={content.creatorName} 
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            referrerPolicy="no-referrer"
          />
        ) : (
          <video 
            src={content.mediaUrl} 
            className="w-full h-full object-cover"
            controls
          />
        )}
        <div className="absolute top-4 left-4 flex gap-2">
          <span className="px-3 py-1 bg-zinc-950/90 backdrop-blur-sm text-xs font-bold rounded-full text-pink-500 shadow-sm">
            {content.category}
          </span>
          {content.isOfficial && (
            <span className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-full shadow-sm flex items-center gap-1">
              <Shield size={10} /> Oficial
            </span>
          )}
        </div>
        <button 
          onClick={handleDownload}
          className="absolute bottom-4 right-4 p-2 bg-zinc-950/90 backdrop-blur-sm rounded-full text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg hover:text-white"
          title="Descargar"
        >
          <UploadIcon size={18} className="rotate-180" />
        </button>
      </div>

      <div className="p-5">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-bold text-zinc-100">{content.creatorName}</h3>
          <button 
            onClick={() => setShowReport(true)}
            className="text-zinc-600 hover:text-red-500 transition-colors"
          >
            <AlertTriangle size={18} />
          </button>
        </div>
        
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 mb-4">
          <span>Fuente: {content.source}</span>
          <span>Obtenido: {content.howObtained}</span>
          <span>Por: {content.uploaderNickname}</span>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => handleVote('pos')}
              className="flex items-center gap-1.5 text-zinc-400 hover:text-pink-500 transition-colors"
            >
              <ThumbsUp size={18} />
              <span className="text-sm font-medium">{content.votesPositive || 0}</span>
            </button>
            <button 
              onClick={() => handleVote('neg')}
              className="flex items-center gap-1.5 text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              <ThumbsDown size={18} />
              <span className="text-sm font-medium">{content.votesNegative || 0}</span>
            </button>
          </div>
          <Link to={`/content/${content.id}`} className="flex items-center gap-1 text-zinc-500 hover:text-pink-500 transition-colors text-sm font-medium">
            <MessageSquare size={18} />
            <span>Comentar</span>
          </Link>
        </div>
      </div>

      {/* Report Modal */}
      <AnimatePresence>
        {showReport && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-zinc-800"
            >
              <h3 className="text-xl font-bold mb-4 text-zinc-100">Reportar Contenido</h3>
              <textarea
                placeholder="¿Por qué reportas este contenido?"
                className="w-full h-32 p-4 bg-zinc-800 border border-zinc-700 rounded-2xl focus:outline-none focus:ring-2 focus:ring-red-500 mb-4 text-zinc-100"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              />
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowReport(false)}
                  className="flex-1 py-3 border border-zinc-700 text-zinc-400 rounded-2xl font-medium hover:bg-zinc-800 hover:text-zinc-100 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleReport}
                  className="flex-1 py-3 bg-red-600 text-white rounded-2xl font-medium hover:bg-red-700 transition-all"
                >
                  Enviar Reporte
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const Upload = ({ profile }: { profile: UserProfile | null }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    creatorName: '',
    source: '',
    howObtained: '',
    mediaType: 'image' as 'image' | 'video',
    category: ''
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || profile.isBanned || !file) return;
    setLoading(true);
    try {
      const storageRef = ref(storage, `content/${Date.now()}_${file.name}`);
      const uploadTask = await uploadBytes(storageRef, file);
      const mediaUrl = await getDownloadURL(uploadTask.ref);

      // Create category if it doesn't exist
      const categoryName = formData.category.trim();
      const catQ = query(collection(db, 'categories'), where('name', '==', categoryName));
      const catSnap = await getDoc(doc(db, 'categories', categoryName.toLowerCase())); // Using lowercase as ID for simplicity
      
      if (!catSnap.exists()) {
        await setDoc(doc(db, 'categories', categoryName.toLowerCase()), {
          name: categoryName,
          createdAt: new Date().toISOString()
        });
      }

      await setDoc(doc(collection(db, 'contents')), {
        ...formData,
        category: categoryName,
        mediaUrl,
        uploaderUid: profile.uid,
        uploaderNickname: profile.nickname,
        isOfficial: profile.role === 'admin',
        votesPositive: 0,
        votesNegative: 0,
        createdAt: new Date().toISOString()
      });
      navigate('/');
    } catch (error) {
      console.error("Upload failed", error);
      alert("Error al subir el archivo.");
    } finally {
      setLoading(false);
    }
  };

  if (!profile) return <div className="text-center py-20 text-zinc-500">Inicia sesión para subir contenido.</div>;
  if (profile.isBanned) return <div className="text-center py-20 text-red-500">Tu cuenta ha sido baneada.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8 text-zinc-100">Subir Contenido</h1>
      
      <form onSubmit={handleSubmit} className="space-y-6 bg-zinc-900 p-8 rounded-3xl border border-zinc-800 shadow-sm">
        <div>
          <label className="block text-sm font-bold text-zinc-400 mb-2">Nombre de la Creadora</label>
          <input
            required
            type="text"
            placeholder="Ej: Amouranth"
            className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 outline-none text-zinc-100"
            value={formData.creatorName}
            onChange={e => setFormData({ ...formData, creatorName: e.target.value })}
          />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-zinc-400 mb-2">Fuente</label>
            <input
              required
              type="text"
              placeholder="IG, OF, Twitch..."
              className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 outline-none text-zinc-100"
              value={formData.source}
              onChange={e => setFormData({ ...formData, source: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-zinc-400 mb-2">Categoría</label>
            <input
              required
              type="text"
              placeholder="Ej: Instagram"
              className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 outline-none text-zinc-100"
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-zinc-400 mb-2">¿Cómo se obtuvo?</label>
          <input
            required
            type="text"
            placeholder="Ej: Captura de pantalla, descarga directa..."
            className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 outline-none text-zinc-100"
            value={formData.howObtained}
            onChange={e => setFormData({ ...formData, howObtained: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-zinc-400 mb-2">Tipo de Media</label>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, mediaType: 'image' })}
              className={cn(
                "flex-1 py-3 rounded-xl font-medium border transition-all",
                formData.mediaType === 'image' ? "bg-pink-600 text-white border-pink-600" : "bg-zinc-800 text-zinc-400 border-zinc-700"
              )}
            >
              Imagen
            </button>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, mediaType: 'video' })}
              className={cn(
                "flex-1 py-3 rounded-xl font-medium border transition-all",
                formData.mediaType === 'video' ? "bg-pink-600 text-white border-pink-600" : "bg-zinc-800 text-zinc-400 border-zinc-700"
              )}
            >
              Video
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-zinc-400 mb-2">Seleccionar Archivo</label>
          <input
            required
            type="file"
            accept={formData.mediaType === 'image' ? 'image/*' : 'video/*'}
            onChange={handleFileChange}
            className="w-full text-zinc-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-zinc-800 file:text-zinc-100 hover:file:bg-zinc-700 transition-all cursor-pointer"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !file}
          className="w-full bg-pink-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-pink-700 transition-all shadow-lg shadow-pink-900/20 disabled:opacity-50"
        >
          {loading ? 'Subiendo...' : 'Publicar Contenido'}
        </button>
      </form>
    </div>
  );
};

const Profile = ({ profile }: { profile: UserProfile | null }) => {
  const [nickname, setNickname] = useState('');
  const [userContent, setUserContent] = useState<Content[]>([]);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (profile) {
      setNickname(profile.nickname);
      const q = query(
        collection(db, 'contents'),
        where('uploaderUid', '==', profile.uid),
        orderBy('createdAt', 'desc')
      );
      return onSnapshot(q, (snapshot) => {
        setUserContent(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Content)));
      });
    }
  }, [profile]);

  const handleUpdateNickname = async () => {
    if (!profile || !nickname.trim()) return;
    setUpdating(true);
    try {
      await setDoc(doc(db, 'users', profile.uid), { nickname }, { merge: true });
      alert('Nickname actualizado!');
    } catch (error) {
      console.error('Error updating nickname:', error);
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => signOut(auth);

  if (!profile) return <div className="text-center py-20 text-zinc-500">Inicia sesión para ver tu perfil.</div>;

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl shadow-xl mb-12">
        <div className="flex justify-between items-start mb-8">
          <h2 className="text-3xl font-bold text-zinc-100">Mi Perfil</h2>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 text-zinc-500 hover:text-red-500 transition-colors text-sm font-bold"
          >
            <LogOut size={18} /> Cerrar Sesión
          </button>
        </div>
        
        <div className="flex items-end gap-4 max-w-md">
          <div className="flex-1">
            <label className="block text-sm font-medium text-zinc-400 mb-2">Apodo Público</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-100 focus:ring-2 focus:ring-pink-500 outline-none transition-all"
            />
          </div>
          <button
            onClick={handleUpdateNickname}
            disabled={updating}
            className="bg-pink-600 text-white font-bold px-8 py-3 rounded-xl hover:bg-pink-700 transition-colors disabled:opacity-50"
          >
            {updating ? 'Guardando...' : 'Actualizar'}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-8">
        <h3 className="text-2xl font-bold text-zinc-100">Mis Aportes</h3>
        <Link to="/upload" className="flex items-center gap-2 text-pink-500 hover:text-pink-400 transition-colors font-bold text-sm">
          <PlusCircle size={18} /> Subir más
        </Link>
      </div>

      {userContent.length === 0 ? (
        <div className="bg-zinc-900/50 border border-dashed border-zinc-800 rounded-3xl py-20 text-center">
          <p className="text-zinc-500">Aún no has subido contenido.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {userContent.map(content => (
            <ContentCard key={content.id} content={content} profile={profile} />
          ))}
        </div>
      )}
    </div>
  );
};

const Admin = ({ profile }: { profile: UserProfile | null }) => {
  const [reports, setReports] = useState<any[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [newAnn, setNewAnn] = useState({ title: '', content: '', type: 'announcement' as 'announcement' | 'ad' });
  const [newCat, setNewCat] = useState('');

  useEffect(() => {
    if (profile?.role !== 'admin') return;
    
    const unsubReports = onSnapshot(query(collection(db, 'reports'), orderBy('createdAt', 'desc')), (snapshot) => {
      setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubUsers = onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc')), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    return () => {
      unsubReports();
      unsubUsers();
    };
  }, [profile]);

  const handleBan = async (uid: string, isBanned: boolean) => {
    await setDoc(doc(db, 'users', uid), { isBanned: !isBanned }, { merge: true });
  };

  const handleDeleteContent = async (contentId: string, reportId?: string) => {
    if (!window.confirm("¿Estás seguro de que quieres eliminar este contenido?")) return;
    try {
      await deleteDoc(doc(db, 'contents', contentId));
      if (reportId) {
        await setDoc(doc(db, 'reports', reportId), { status: 'resolved' }, { merge: true });
      }
      alert("Contenido eliminado con éxito.");
    } catch (error) {
      console.error("Delete failed", error);
      alert("Error al eliminar el contenido.");
    }
  };

  const handleCreateAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    await setDoc(doc(collection(db, 'announcements')), {
      ...newAnn,
      createdAt: new Date().toISOString()
    });
    setNewAnn({ title: '', content: '', type: 'announcement' });
  };

  const handleCreateCat = async (e: React.FormEvent) => {
    e.preventDefault();
    await setDoc(doc(collection(db, 'categories')), {
      name: newCat,
      createdAt: new Date().toISOString()
    });
    setNewCat('');
  };

  if (profile?.role !== 'admin') return <div className="text-center py-20 text-zinc-500">Acceso denegado.</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-12 text-zinc-100">Panel de Administración</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Reports */}
        <section>
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-2 text-zinc-100">
            <AlertTriangle className="text-red-500" /> Reportes Pendientes
          </h2>
          <div className="space-y-4">
            {reports.filter(r => r.status === 'pending').map(report => (
              <div key={report.id} className="bg-zinc-900 p-6 rounded-3xl border border-zinc-800 shadow-sm">
                <p className="text-sm text-zinc-500 mb-2">ID Contenido: {report.contentId}</p>
                <p className="font-medium text-zinc-300 mb-4">Razón: {report.reason}</p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleDeleteContent(report.contentId, report.id)}
                    className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-all"
                  >
                    Eliminar Contenido
                  </button>
                  <button 
                    onClick={() => setDoc(doc(db, 'reports', report.id), { status: 'resolved' }, { merge: true })}
                    className="px-4 py-2 bg-zinc-800 text-zinc-400 rounded-xl text-sm font-bold hover:bg-zinc-700 transition-all"
                  >
                    Ignorar
                  </button>
                </div>
              </div>
            ))}
            {reports.filter(r => r.status === 'pending').length === 0 && <p className="text-zinc-500">No hay reportes.</p>}
          </div>
        </section>

        {/* Announcements & Categories */}
        <section className="space-y-12">
          <div className="bg-zinc-900 p-8 rounded-3xl border border-zinc-800 shadow-sm">
            <h2 className="text-2xl font-bold mb-6 text-zinc-100">Nuevo Anuncio / Publicidad</h2>
            <form onSubmit={handleCreateAnn} className="space-y-4">
              <input
                placeholder="Título"
                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-600 text-zinc-100"
                value={newAnn.title}
                onChange={e => setNewAnn({ ...newAnn, title: e.target.value })}
              />
              <textarea
                placeholder="Contenido"
                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-600 text-zinc-100"
                value={newAnn.content}
                onChange={e => setNewAnn({ ...newAnn, content: e.target.value })}
              />
              <select
                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl outline-none text-zinc-100"
                value={newAnn.type}
                onChange={e => setNewAnn({ ...newAnn, type: e.target.value as any })}
              >
                <option value="announcement">Anuncio General</option>
                <option value="ad">Publicidad</option>
              </select>
              <button className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all">Publicar</button>
            </form>
          </div>

          <div className="bg-zinc-900 p-8 rounded-3xl border border-zinc-800 shadow-sm">
            <h2 className="text-2xl font-bold mb-6 text-zinc-100">Crear Categoría</h2>
            <form onSubmit={handleCreateCat} className="flex gap-2">
              <input
                placeholder="Nombre de categoría..."
                className="flex-1 px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl outline-none focus:ring-2 focus:ring-pink-600 text-zinc-100"
                value={newCat}
                onChange={e => setNewCat(e.target.value)}
              />
              <button className="px-6 bg-pink-600 text-white rounded-xl font-bold hover:bg-pink-700 transition-all">Añadir</button>
            </form>
          </div>
        </section>

        {/* Users */}
        <section className="lg:col-span-2">
          <h2 className="text-2xl font-bold mb-6 text-zinc-100">Gestión de Usuarios</h2>
          <div className="bg-zinc-900 rounded-3xl border border-zinc-800 shadow-sm overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-zinc-950 border-b border-zinc-800">
                <tr>
                  <th className="px-6 py-4 font-bold text-zinc-400">Apodo</th>
                  <th className="px-6 py-4 font-bold text-zinc-400">Rol</th>
                  <th className="px-6 py-4 font-bold text-zinc-400">Estado</th>
                  <th className="px-6 py-4 font-bold text-zinc-400">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.uid} className="border-b border-zinc-800 last:border-0">
                    <td className="px-6 py-4 text-zinc-100">{u.nickname}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-2 py-1 rounded-lg text-xs font-bold uppercase",
                        u.role === 'admin' ? "bg-purple-900/30 text-purple-400 border border-purple-800/50" : "bg-zinc-800 text-zinc-400"
                      )}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {u.isBanned ? (
                        <span className="text-red-500 font-medium">Baneado</span>
                      ) : (
                        <span className="text-emerald-500 font-medium">Activo</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => handleBan(u.uid, u.isBanned)}
                        className={cn(
                          "px-4 py-1.5 rounded-xl text-sm font-bold transition-colors",
                          u.isBanned ? "bg-emerald-900/30 text-emerald-400 hover:bg-emerald-900/50" : "bg-red-900/30 text-red-400 hover:bg-red-900/50"
                        )}
                      >
                        {u.isBanned ? 'Desbanear' : 'Banear'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

interface Comment {
  id: string;
  contentId: string;
  userUid: string;
  userNickname: string;
  text: string;
  createdAt: any;
}

const ContentDetail = ({ profile }: { profile: UserProfile | null }) => {
  const { id } = useParams();
  const [content, setContent] = useState<Content | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    if (!id) return;
    const unsubContent = onSnapshot(doc(db, 'contents', id), (doc) => {
      if (doc.exists()) setContent({ id: doc.id, ...doc.data() } as Content);
    });

    const q = query(collection(db, 'comments'), where('contentId', '==', id), orderBy('createdAt', 'desc'));
    const unsubComments = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Comment)));
    });

    return () => {
      unsubContent();
      unsubComments();
    };
  }, [id]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newComment.trim() || !id) return;
    try {
      await setDoc(doc(collection(db, 'comments')), {
        contentId: id,
        userUid: profile.uid,
        userNickname: profile.nickname,
        text: newComment,
        createdAt: new Date().toISOString()
      });
      setNewComment('');
    } catch (error) {
      console.error("Comment failed", error);
    }
  };

  if (!content) return <div className="text-center py-20 text-zinc-500">Cargando...</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-zinc-900 rounded-3xl overflow-hidden shadow-sm border border-zinc-800">
          {content.mediaType === 'image' ? (
            <img src={content.mediaUrl} alt={content.creatorName} className="w-full h-auto" referrerPolicy="no-referrer" />
          ) : (
            <video src={content.mediaUrl} className="w-full h-auto" controls />
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-zinc-900 p-6 rounded-3xl border border-zinc-800 shadow-sm">
            <h1 className="text-3xl font-bold mb-4 text-zinc-100">{content.creatorName}</h1>
            <div className="flex flex-wrap gap-4 text-sm text-zinc-500 mb-6">
              <span className="px-3 py-1 bg-pink-900/30 text-pink-400 rounded-full font-bold border border-pink-800/50">{content.category}</span>
              <span>Fuente: {content.source}</span>
              <span>Obtenido: {content.howObtained}</span>
              <span>Subido por: {content.uploaderNickname}</span>
            </div>
            
            <div className="flex items-center gap-6 pt-6 border-t border-zinc-800">
              <div className="flex items-center gap-2">
                <ThumbsUp className="text-pink-500" size={24} />
                <span className="text-xl font-bold text-zinc-100">{content.votesPositive || 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <ThumbsDown className="text-zinc-500" size={24} />
                <span className="text-xl font-bold text-zinc-100">{content.votesNegative || 0}</span>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 p-6 rounded-3xl border border-zinc-800 shadow-sm flex-1 flex flex-col min-h-[400px]">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-zinc-100">
              <MessageSquare size={20} /> Comentarios ({comments.length})
            </h2>

            <div className="flex-1 overflow-y-auto space-y-4 mb-6 pr-2 custom-scrollbar">
              {comments.map(comment => (
                <div key={comment.id} className="p-4 bg-zinc-800/50 rounded-2xl border border-zinc-800">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-sm text-zinc-200">{comment.userNickname}</span>
                    <span className="text-[10px] text-zinc-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-zinc-400">{comment.text}</p>
                </div>
              ))}
              {comments.length === 0 && <p className="text-center text-zinc-500 py-10">No hay comentarios aún.</p>}
            </div>

            <form onSubmit={handlePostComment} className="mt-auto">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={profile ? "Escribe un comentario..." : "Inicia sesión para comentar"}
                  disabled={!profile || profile.isBanned}
                  className="flex-1 px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 outline-none text-sm text-zinc-100"
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={!profile || profile.isBanned || !newComment.trim()}
                  className="px-6 bg-pink-600 text-white rounded-xl font-bold hover:bg-pink-700 disabled:opacity-50 transition-colors"
                >
                  Enviar
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        const unsub = onSnapshot(doc(db, 'users', u.uid), (doc) => {
          if (doc.exists()) {
            setProfile(doc.data() as UserProfile);
          }
        });
        return unsub;
      } else {
        setProfile(null);
      }
    });
  }, []);

  return (
    <Router>
      <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-pink-900 selection:text-pink-100">
        <Navbar user={user} profile={profile} />
        
        <main className="pb-24">
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/" element={<Home profile={profile} />} />
              <Route path="/search" element={<SearchPage profile={profile} />} />
              <Route path="/upload" element={<Upload profile={profile} />} />
              <Route path="/admin" element={<Admin profile={profile} />} />
              <Route path="/profile" element={<Profile profile={profile} />} />
              <Route path="/content/:id" element={<ContentDetail profile={profile} />} />
            </Routes>
          </AnimatePresence>
        </main>

        <SuggestionOverlay user={user} />
      </div>
    </Router>
  );
}
