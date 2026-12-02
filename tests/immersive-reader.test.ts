import {describe,expect,it} from "vitest";
import {builtinReaderPassages} from "../src/features/immersive/reader-passages";
import {cueForSegment,parseReaderImport,validateReaderPassage} from "../src/features/immersive/reader-model";
import {createReaderPlayback,type ReaderSpeech,type SpeechEvents,type ReaderPlaybackState} from "../src/features/immersive/reader-playback";
import {primaryNavLinks} from "../src/config/site";
describe("Immersive Reader",()=>{
  it("registers a new independent route and validates both prepared passages",()=>{
    expect(primaryNavLinks.some(link=>link.href==="/immersive-reader")).toBe(true);
    expect(builtinReaderPassages.map(p=>p.language)).toEqual(["latin","greek"]);
    for(const p of builtinReaderPassages)expect(validateReaderPassage(p)).toEqual(p);
    expect(builtinReaderPassages[0].cues[3].segments).toEqual([3,5]);
    expect(cueForSegment(builtinReaderPassages[0],5,0)).toBe(3);
    expect(builtinReaderPassages[1].cues[1].segments).toEqual([3]);
  });
  it("validates imports and rejects missing or out-of-range alignment",()=>{
    const sample=builtinReaderPassages[0];
    expect(parseReaderImport("```json\n"+JSON.stringify(sample)+"\n```")).toEqual(sample);
    expect(()=>validateReaderPassage({...sample,cues:[{english:"test",segments:[999]}]})).toThrow("Invalid alignment");
    expect(()=>validateReaderPassage({...sample,cues:[{english:"test",segments:[0]}]})).toThrow("Every source segment");
  });
  it("advances only when speech finishes, ignores cancelled events, and seeks correctly",()=>{
    const calls:{text:string;events:SpeechEvents;rate:number}[]=[];
    const states:ReaderPlaybackState[]=[];
    const speech:ReaderSpeech={speak(text,rate,_voice,events){calls.push({text,events,rate});},cancel(){}};
    const player=createReaderPlayback(speech,s=>states.push(s));
    const passage=builtinReaderPassages[0];
    player.setPassage(passage.cues);player.play();
    expect(calls).toHaveLength(1);expect(states.at(-1)?.status).toBe("starting");
    calls[0].events.start();expect(states.at(-1)?.status).toBe("speaking");
    calls[0].events.end();expect(states.at(-1)?.index).toBe(1);
    const cancelled=calls[1].events;
    player.seek(3,true);
    expect(calls.at(-1)?.text).toBe("must have");
    cancelled.end();expect(states.at(-1)?.index).toBe(3);
    player.pause();const paused=calls.at(-1)!.events;paused.end();expect(states.at(-1)?.status).toBe("paused");
    player.play();expect(calls.at(-1)?.text).toBe("must have");
    player.setSettings(.75,"voice");expect(calls.at(-1)?.rate).toBe(.75);
    player.seek(passage.cues.length-1,true);calls.at(-1)!.events.end();expect(states.at(-1)?.status).toBe("complete");
    player.play();expect(calls.at(-1)?.text).toBe(passage.cues[0].english);
    player.dispose();
  });
});
