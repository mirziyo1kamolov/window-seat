/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Terminal, Image as ImageIcon, MapPin, CloudRain, Settings, Activity, Menu, X, Download, ExternalLink } from 'lucide-react';

const staticFilesUrl = 'https://www.gstatic.com/aistudio/starter-apps/window_seat/';

interface TemplateImage {
  id: string;
  imageUrl: string;
  location: string;
  specific_view: string;
  aspect_ratio: string;
}

interface GroundingSource {
  domain: string;
  uri: string;
}

const TEMPLATE_IMAGES: TemplateImage[] = [
  {
    id: '1',
    imageUrl: staticFilesUrl + 'espiritu_pampa.png',
    location: "Peru",
    specific_view: "Espiritu Pampa",
    aspect_ratio: "21:9"
  },
  {
    id: '2',
    imageUrl: staticFilesUrl + 'overijse_david.png',
    location: "Overijse, Belgium",
    specific_view: "Michelangelo's David",
    aspect_ratio: "2:3"
  },
  {
    id: '3',
    imageUrl: staticFilesUrl + 'lake_district.png',
    location: "Lake District, UK",
    specific_view: "Skiddaw House",
    aspect_ratio: "21:9"
  },
];

export default function App() {
  const [location, setLocation] = useState(TEMPLATE_IMAGES[0].location);
  const [specificView, setSpecificView] = useState(TEMPLATE_IMAGES[0].specific_view);
  const [weatherMode, setWeatherMode] = useState<'realtime' | 'manual'>('realtime');
  const [manualWeather, setManualWeather] = useState('Heavy rain, neon reflections');
  const [aspectRatio, setAspectRatio] = useState(TEMPLATE_IMAGES[0].aspect_ratio);

  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('SYSTEM IDLE');
  const [weatherData, setWeatherData] = useState('');
  const [generatedImage, setGeneratedImage] = useState('');
  const [error, setError] = useState('');
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);

  const [hasInteracted, setHasInteracted] = useState(false);
  const [templateIndex, setTemplateIndex] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (hasInteracted) return;

    const interval = setInterval(() => {
      setTemplateIndex((prev) => {
        const nextIndex = (prev + 1) % TEMPLATE_IMAGES.length;
        setLocation(TEMPLATE_IMAGES[nextIndex].location);
        setSpecificView(TEMPLATE_IMAGES[nextIndex].specific_view);
        setAspectRatio(TEMPLATE_IMAGES[nextIndex].aspect_ratio);
        return nextIndex;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [hasInteracted]);

  const stopRotation = () => {
    if (!hasInteracted) {
      setHasInteracted(true);
    }
  };

  const getRealtimeWeather = async (loc: string) => {
    const response = await fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: loc }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP error ${response.status}`);
    }

    const data = await response.json();
    if (Array.isArray(data.sources)) {
      setGroundingSources(data.sources);
    }
    return data.weather || "Unknown weather conditions.";
  };

  const handleGenerate = async () => {
    if (!location || !specificView) {
      setError("Location and Specific View are required.");
      return;
    }

    setIsGenerating(true);
    setError('');
    setGeneratedImage('');
    setWeatherData('');
    setGroundingSources([]);
    setHasInteracted(true);

    try {
      let weather = manualWeather;
      if (weatherMode === 'realtime') {
        setStatusMessage('FETCHING REALTIME METEOROLOGICAL DATA...');
        weather = await getRealtimeWeather(location);
        setWeatherData(weather);
      } else {
        setWeatherData(weather);
      }

      setStatusMessage('SYNTHESIZING VISUAL DATA VIA GEMINI 3.1 FLASH IMAGE...');
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location,
          specific_view: specificView,
          weather,
          aspect_ratio: aspectRatio,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${response.status}`);
      }

      const data = await response.json();
      if (data.imageUrl) {
        setGeneratedImage(data.imageUrl);
      }
      setStatusMessage('SEQUENCE COMPLETE.');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred during generation.");
      setStatusMessage('ERROR ENCOUNTERED.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const link = document.createElement('a');
    link.href = generatedImage;
    link.download = `window-seat-${location.replace(/\s+/g, '-').toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col lg:flex-row h-full w-full overflow-hidden">
      {/* Mobile Header */}
      <div className="lg:hidden h-14 tech-border-b flex items-center px-4 justify-between bg-[#E4E3E0] shrink-0 z-40">
        <div className="flex items-center gap-2">
          <Terminal size={18} className="text-[#141414]" />
          <h1 className="font-serif italic text-sm uppercase tracking-widest font-bold">Window Seat</h1>
        </div>
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 hover:bg-black/5 rounded-full transition-colors"
        >
          {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Sidebar */}
      <div className={`
        fixed lg:relative inset-0 lg:inset-auto z-30 lg:z-10
        w-full lg:w-80 h-full flex flex-col bg-[#E4E3E0] shrink-0
        transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        tech-border-r
      `}>
        <div className="p-4 tech-border-b hidden lg:flex items-center gap-3">
          <Terminal size={20} className="text-[#141414]" />
          <div>
            <h1 className="font-serif italic text-sm uppercase tracking-widest font-bold">Window Seat</h1>
            <div className="text-[10px] data-value opacity-60">Model: Gemini 3.1 Flash Image</div>
          </div>
        </div>

        <div className="p-6 flex-1 overflow-y-auto flex flex-col gap-8">
          {/* Mobile Close Button (Inside Sidebar) */}
          <div className="lg:hidden flex justify-end mb-4">
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 tech-border rounded-sm data-value text-[10px] uppercase">
              Close Settings
            </button>
          </div>
          {/* Location */}
          <div>
            <label className="col-header flex items-center gap-2 mb-3">
              <MapPin size={14} /> 01. Location
            </label>
            <input
              className="input-field"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                stopRotation();
              }}
              placeholder="e.g. Tokyo, Japan"
            />
          </div>

          {/* Specific View */}
          <div>
            <label className="col-header flex items-center gap-2 mb-3">
              <ImageIcon size={14} /> 02. Specific View
            </label>
            <input
              className="input-field"
              value={specificView}
              onChange={(e) => {
                setSpecificView(e.target.value);
                stopRotation();
              }}
              placeholder="e.g. Shinjuku Gyoen"
            />
          </div>

          {/* Weather Mode */}
          <div>
            <label className="col-header flex items-center gap-2 mb-3">
              <CloudRain size={14} /> 03. Weather Source
            </label>
            <div className="flex gap-6 data-value text-sm mt-2">
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-70 transition-opacity">
                <input
                  type="radio"
                  name="weatherMode"
                  className="accent-[#141414]"
                  checked={weatherMode === 'realtime'}
                  onChange={() => {
                    setWeatherMode('realtime');
                    stopRotation();
                  }}
                />
                Realtime
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-70 transition-opacity">
                <input
                  type="radio"
                  name="weatherMode"
                  className="accent-[#141414]"
                  checked={weatherMode === 'manual'}
                  onChange={() => {
                    setWeatherMode('manual');
                    stopRotation();
                  }}
                />
                Manual
              </label>
            </div>
          </div>

          {/* Manual Weather Input */}
          {weatherMode === 'manual' && (
            <div className="animate-in fade-in slide-in-from-top-2 duration-200">
              <label className="col-header block mb-3">03b. Weather Conditions</label>
              <input
                className="input-field"
                value={manualWeather}
                onChange={(e) => {
                  setManualWeather(e.target.value);
                  stopRotation();
                }}
                placeholder="e.g. Heavy rain, neon reflections"
              />
            </div>
          )}

          {/* Aspect Ratio */}
          <div>
            <label className="col-header flex items-center gap-2 mb-3">
              <Settings size={14} /> 04. Window Size (Aspect Ratio)
            </label>
            <select
              className="input-field cursor-pointer"
              value={aspectRatio}
              onChange={(e) => {
                setAspectRatio(e.target.value);
                stopRotation();
              }}
            >
              {['1:1', '9:16', '16:9', '3:4', '4:3', '3:2', '2:3', '5:4', '4:5', '21:9', '4:1', '1:4', '8:1', '1:8'].map(ar => (
                <option key={ar} value={ar}>{ar}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-4 tech-border-t bg-[#E4E3E0]">
          <button
            className="btn-primary w-full flex items-center justify-center gap-2"
            onClick={() => {
              handleGenerate();
              setIsSidebarOpen(false);
            }}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <>
                <Activity size={16} className="animate-pulse" />
                Processing...
              </>
            ) : (
              'Initialize Sequence'
            )}
          </button>
        </div>
      </div>

      {/* Main Area */}
      <div className="flex-1 flex flex-col h-full bg-[#E4E3E0] min-w-0 relative overflow-y-auto lg:overflow-hidden">
        {/* Top Bar: Status */}
        <div className="h-14 tech-border-b hidden lg:flex items-center px-6 justify-between shrink-0">
          <div className="col-header flex items-center gap-2">
            <Activity size={14} className={isGenerating ? 'animate-pulse' : ''} />
            Status Log
          </div>
          <div className="flex items-center gap-4">
            {error && <div className="data-value text-xs text-red-600 font-bold">{error}</div>}
            <div className="data-value text-xs bg-[#141414] text-[#E4E3E0] px-3 py-1 rounded-sm">
              {statusMessage}
            </div>
          </div>
        </div>

        {/* Mobile Status Bar */}
        <div className="lg:hidden h-10 tech-border-b flex items-center px-4 justify-between bg-[#E4E3E0]/80 backdrop-blur-sm shrink-0">
          <div className="data-value text-[9px] uppercase tracking-tighter truncate">
            {statusMessage}
          </div>
          {error && <div className="data-value text-[9px] text-red-600 font-bold">ERR</div>}
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden relative min-h-[calc(100dvh-6rem)] lg:min-h-0">
          {/* Image Display */}
          <div className="flex-1 p-4 lg:p-8 flex flex-col items-center justify-center relative min-w-0 overflow-visible lg:overflow-hidden">
            {generatedImage || (!hasInteracted && TEMPLATE_IMAGES[templateIndex]) ? (
              <div className="relative w-full h-full flex items-center justify-center group">
                <img
                  src={generatedImage || TEMPLATE_IMAGES[templateIndex].imageUrl}
                  alt="Window View"
                  className="max-w-full max-h-full object-contain shadow-2xl tech-border"
                />

                {generatedImage && (
                  <button
                    onClick={handleDownload}
                    className="absolute top-4 left-4 bg-[#141414] text-[#E4E3E0] p-2 tech-border opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 data-value text-[10px]"
                    title="Download Image"
                  >
                    <Download size={14} />
                    <span className="hidden sm:inline">SAVE IMAGE</span>
                  </button>
                )}

                {!generatedImage && !hasInteracted && (
                  <div className="absolute top-4 right-4 bg-[#141414] text-[#E4E3E0] px-2 py-1 text-[8px] uppercase tracking-widest animate-pulse">
                    Preview Mode
                  </div>
                )}

                {/* Grounding Sources */}
                {generatedImage && groundingSources.length > 0 && (
                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-x-3 gap-y-1 bg-[#141414]/80 backdrop-blur-sm px-3 py-2 rounded-sm">
                    <span className="data-value text-[9px] uppercase tracking-widest text-[#E4E3E0]/60">Sources:</span>
                    {groundingSources.filter((source) => /^https?:\/\//i.test(String(source.uri || ''))).map((source, i) => (
                      <a
                        key={i}
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="data-value text-[10px] text-[#E4E3E0] hover:underline flex items-center gap-1"
                      >
                        {source.domain}
                        <ExternalLink size={8} className="opacity-60" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="data-value opacity-30 text-xs lg:text-sm border border-dashed border-[#141414] p-8 lg:p-12 flex flex-col items-center gap-4">
                <ImageIcon size={32} opacity={0.5} />
                [ AWAITING VISUAL DATA ]
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
