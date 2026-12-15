import React, { useState } from 'react';
import { BookOpen, Shield, FileText, Sparkles, Compass, X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

interface SystemManualModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemManualModal: React.FC<SystemManualModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'guide' | 'tos' | 'privacy'>('overview');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-manual-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-neutral-950 text-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-neutral-800 flex flex-col space-y-6 animate-in zoom-in-95 duration-200 overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close System Manual Modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors z-10"
        >
          <X size={15} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 border-b border-neutral-800 pb-5 shrink-0">
          <div className="w-12 h-12 rounded-full bg-black border border-neutral-800 text-white flex items-center justify-center shadow-md shrink-0">
            <MimiWordmark height={20} variant="white" title={null} />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-400">
              <BookOpen size={12} className="text-[#109E6C]" />
              <span>SYSTEM MANUAL // OFFICIAL DOCUMENTATION</span>
            </div>
            <h2 id="system-manual-title" className="font-serif italic text-2xl sm:text-3xl text-white">
              Mimi::you System Manual & Policies
            </h2>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 pb-4 shrink-0">
          {(
            [
              { id: 'overview', label: '01. Overview', icon: <Sparkles size={13} /> },
              { id: 'guide', label: '02. System Guide', icon: <Compass size={13} /> },
              { id: 'tos', label: '03. Terms of Service', icon: <FileText size={13} /> },
              { id: 'privacy', label: '04. Privacy Policy', icon: <Shield size={13} /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#109E6C] text-white shadow-xs font-bold'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 pr-2 text-left font-serif text-neutral-300">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400 block">
                  INTRODUCTION TO MIMI::YOU
                </span>
                <h3 className="font-serif italic text-2xl text-white">
                  An Editorial, Curatorial & Reflective Publishing Engine
                </h3>
                <p className="font-sans text-sm text-neutral-300 leading-relaxed">
                  Mimi::you is a museum-grade editorial instrument designed for curators, thinkers, and creators who view spontaneous thought, archival artifacts, and tactile media as material for publication. Rather than functioning as a standard conversational chatbot, Mimi::you projects your thoughts into bound, multi-act zine monographs, structural editions, and semantic taste constellations.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-2">
                  <div className="font-mono text-xs uppercase text-emerald-400 font-bold">Multimodal Synthesis</div>
                  <p className="font-sans text-xs text-neutral-400">
                    Upload images, voice recordings, and text fragments; Gemini reasons across them to generate museum-quality prose and typographic plates.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-2">
                  <div className="font-mono text-xs uppercase text-emerald-400 font-bold">Aesthetic Dossier & Scry</div>
                  <p className="font-sans text-xs text-neutral-400">
                    A living taste monograph paired with six-mode cultural discovery to trace lineages, dialectics, and explicit creative boundaries.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-2">
                  <div className="font-mono text-xs uppercase text-emerald-400 font-bold">Proscenium & Field Guide</div>
                  <p className="font-sans text-xs text-neutral-400">
                    Permanent foundational zine works live in the Proscenium Field Guide under canonical /z/:slug public routes alongside live reader editions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400 block">
                  HOW TO USE THE SYSTEM
                </span>
                <h3 className="font-serif italic text-2xl text-white">
                  Navigation & Curation Architecture
                </h3>
              </div>

              <div className="space-y-4 font-sans text-sm text-neutral-300">
                <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                  <strong className="font-mono text-xs uppercase text-white block">01. The Studio</strong>
                  <p className="text-xs text-neutral-400">
                    Enter spontaneous thoughts, attach media accessions, toggle reasoning depth (Lite, Standard, or Deep Thinking), and bind your issue into a multi-act zine.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                  <strong className="font-mono text-xs uppercase text-white block">02. Aesthetic Dossier & Tailor</strong>
                  <p className="text-xs text-neutral-400">
                    Calibrate your core psychological season, processing mode, chromatic palette, and inspirational signifiers to personalize every output.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                  <strong className="font-mono text-xs uppercase text-white block">03. Scry Engine & Obsidian Mirror</strong>
                  <p className="text-xs text-neutral-400">
                    Explore 6 cultural discovery modes, run clinical diagnostics, and receive oracular mirror readings with multi-axis chromatic vectors and citation trails.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                  <strong className="font-mono text-xs uppercase text-white block">04. Pocket Archive & Proscenium Field Guide</strong>
                  <p className="text-xs text-neutral-400">
                    Save favorite zine cards, omens, and plates to your Pocket, and browse foundational works (*Mimi::you*, *Psyche and The Feed*, *Solitairia*) inside Proscenium’s Field Guide collection.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1">
                  <strong className="font-mono text-xs uppercase text-white block">05. Sovereign Analytics & Language</strong>
                  <p className="text-xs text-neutral-400">
                    Track your API usage velocity and storage consumption in real-time. Calibrate your preferred linguistic locale to dictate editorial translation across all generated prose.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tos' && (
            <div className="space-y-6 font-sans text-xs sm:text-sm text-neutral-300 leading-relaxed">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400 block">
                  TERMS OF SERVICE
                </span>
                <h3 className="font-serif italic text-2xl text-white">
                  User Agreements & Intellectual Property Standards
                </h3>
              </div>

              <p>
                By accessing and utilizing Mimi::you, you agree to be bound by these Terms of Service. This application is provided as an experimental curatorial and editorial platform.
              </p>

              <div className="space-y-3 pt-2">
                <h4 className="font-mono text-xs uppercase text-white font-bold">1. AI-Generated Content & Usage</h4>
                <p className="text-neutral-400">
                  Outputs generated by Mimi::you are synthesized through Google Gemini generative models. You retain ownership of your original input texts and uploaded media assets, subject to Google Cloud AI Studio terms.
                </p>

                <h4 className="font-mono text-xs uppercase text-white font-bold">2. Sovereign Tier & API Keys</h4>
                <p className="text-neutral-400">
                  Subscribers to the Sovereign Tier or users providing custom Gemini API keys are responsible for maintaining the confidentiality of their credentials and managing usage quotas.
                </p>

                <h4 className="font-mono text-xs uppercase text-white font-bold">3. Acceptable Use</h4>
                <p className="text-neutral-400">
                  You agree not to use Mimi::you to generate harmful, illicit, or defamatory material, or attempt to compromise cloud database security rules.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-6 font-sans text-xs sm:text-sm text-neutral-300 leading-relaxed">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400 block">
                  PRIVACY POLICY
                </span>
                <h3 className="font-serif italic text-2xl text-white">
                  Data Persistence, Firestore & Security
                </h3>
              </div>

              <p>
                Mimi::you respects your digital sovereignty. We collect minimal telemetry necessary to provide reliable zine curation and multi-device synchronization.
              </p>

              <div className="space-y-3 pt-2">
                <h4 className="font-mono text-xs uppercase text-white font-bold">1. Local & Cloud Storage</h4>
                <p className="text-neutral-400">
                  By default, your zine issues, taste graph, and pocket archive are stored locally in your browser. When you link a Google account, data synchronizes securely with Firebase Firestore (`memeindex` database) under strict security rules.
                </p>

                <h4 className="font-mono text-xs uppercase text-white font-bold">2. API Key Security</h4>
                <p className="text-neutral-400">
                  Custom Gemini API keys provided for Sovereign Tier access are stored securely in local browser state and hashed with SHA-256 when saved to Firestore for authentication verification.
                </p>

                <h4 className="font-mono text-xs uppercase text-white font-bold">3. Data Retention</h4>
                <p className="text-neutral-400">
                  You may export your complete account manifest or wipe local/cloud records at any time via the User Profile / Settings chamber.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-neutral-800 flex items-center justify-between shrink-0">
          <span className="font-mono text-[9px] uppercase tracking-widest text-neutral-500">
            MIMI::YOU SYSTEM PROTOCOL V2.5
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};
