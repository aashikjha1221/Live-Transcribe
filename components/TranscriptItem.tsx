import React from 'react';
import { Speaker, TranscriptItem as TranscriptItemType } from '../types';
import { User, Bot } from 'lucide-react';

interface Props {
  item: TranscriptItemType;
}

export const TranscriptItem: React.FC<Props> = ({ item }) => {
  const isUser = item.speaker === Speaker.USER;
  
  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[85%] md:max-w-[70%] gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        
        {/* Avatar */}
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isUser ? 'bg-indigo-600' : 'bg-emerald-600'}`}>
          {isUser ? <User size={16} className="text-white" /> : <Bot size={16} className="text-white" />}
        </div>

        {/* Message Bubble */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
          <div className={`px-4 py-3 rounded-2xl text-base leading-relaxed shadow-sm 
            ${isUser 
              ? 'bg-indigo-600 text-white rounded-tr-sm' 
              : 'bg-slate-800 text-slate-100 rounded-tl-sm border border-slate-700'
            } ${item.isPartial ? 'opacity-80' : 'opacity-100'}`}>
            
            {item.text}
            {item.isPartial && (
               <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-current animate-pulse"/>
            )}
          </div>
          <span className="text-xs text-slate-500 mt-1 px-1">
            {item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>

      </div>
    </div>
  );
};
