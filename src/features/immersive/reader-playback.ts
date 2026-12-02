import type { ReaderCue } from "./reader-model";
export type ReaderPlaybackState = { index: number; playing: boolean; status: "idle"|"starting"|"speaking"|"paused"|"complete"|"error"; error?:string };
export type SpeechEvents = { start:()=>void; end:()=>void; error:(message:string)=>void };
export type ReaderSpeech = { speak(text:string,rate:number,voiceURI:string,events:SpeechEvents):void; cancel():void };

/** Each narration cue is an actual utterance. No estimated timers advance
 * the original-language highlight. A generation token ignores events from
 * cancelled utterances during seeks, pause, passage changes or unmount. */
export function createReaderPlayback(speech:ReaderSpeech, notify:(state:ReaderPlaybackState)=>void) {
  let generation=0;
  let state:ReaderPlaybackState={index:0,playing:false,status:"idle"};
  let cues:readonly ReaderCue[]=[];
  let rate=1,voiceURI="";
  function publish(next:ReaderPlaybackState){state=next;notify({...state});}
  function invalidate(){generation++;speech.cancel();}
  function speak(index:number){
    if(index<0||index>=cues.length){publish({index:Math.max(0,cues.length-1),playing:false,status:"complete"});return;}
    const token=++generation;
    publish({index,playing:true,status:"starting"});
    try{
      speech.speak(cues[index].english,rate,voiceURI,{
        start:()=>{if(token===generation)publish({index,playing:true,status:"speaking"});},
        end:()=>{if(token===generation)speak(index+1);},
        error:message=>{if(token===generation){generation++;publish({index,playing:false,status:"error",error:message});}},
      });
    }catch(error){if(token===generation)publish({index,playing:false,status:"error",error:error instanceof Error?error.message:"Unable to start narration."});}
  }
  return {
    setPassage(next:readonly ReaderCue[],index=0){invalidate();cues=next;publish({index:Math.max(0,Math.min(index,cues.length-1)),playing:false,status:"idle"});},
    setSettings(nextRate:number,nextVoice:string){rate=nextRate;voiceURI=nextVoice;if(state.playing){invalidate();speak(state.index);}},
    play(){if(!cues.length||state.playing)return;invalidate();speak(state.status==="complete"?0:state.index);},
    pause(){invalidate();publish({index:state.index,playing:false,status:"paused"});},
    seek(index:number,resume=false){invalidate();const next=Math.max(0,Math.min(index,cues.length-1));if(resume)speak(next);else publish({index:next,playing:false,status:"paused"});},
    stop(){invalidate();publish({index:0,playing:false,status:"idle"});},
    dispose(){invalidate();},
  };
}
export function browserReaderSpeech():ReaderSpeech {
  let current:SpeechSynthesisUtterance|null=null;
  return {
    speak(text,rate,voiceURI,events){
      if(typeof window==="undefined"||!window.speechSynthesis||typeof SpeechSynthesisUtterance==="undefined")throw new Error("English narration is unavailable in this browser.");
      const utterance=new SpeechSynthesisUtterance(text);
      current=utterance;
      utterance.lang="en-US";utterance.rate=rate;
      const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith("en"));
      const voice=voices.find(v=>v.voiceURI===voiceURI)??voices.find(v=>v.localService&&v.lang==="en-US")??voices.find(v=>v.localService)??voices[0];
      if(voice) {utterance.voice=voice;utterance.lang=voice.lang;}
      utterance.onstart=()=>events.start();
      utterance.onend=()=>{if(current===utterance)current=null;events.end();};
      utterance.onerror=e=>{if(current===utterance)current=null;events.error("Narration could not play ("+e.error+"). Choose another English voice and try again.");};
      window.speechSynthesis.speak(utterance);
    },
    cancel(){if(typeof window!=="undefined"&&window.speechSynthesis&&current){const old=current;current=null;old.onstart=null;old.onend=null;old.onerror=null;window.speechSynthesis.cancel();}},
  };
}
