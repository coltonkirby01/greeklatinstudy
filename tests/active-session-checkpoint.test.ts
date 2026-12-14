import { describe, it, expect } from "vitest";
import { checkpointDecision, parseCheckpoint, type Checkpoint } from "../src/features/study/active-session-checkpoint";
const checkpoint: Checkpoint = { version:1, signature:"selected", session:{id:"learner",startedAt:10}, visitStartedAt:20, currentKey:"deck:2", shuffle:{signature:"deck",remaining:["deck:3"],lastOrder:["deck:1","deck:2","deck:3"]}, recentSourceIds:["deck"], recentCandidateKeys:["deck:1","deck:2"], forcedNextKey:null, warmup:null, markedFlash:{label:"Ever wrong",cycle:{originalKeys:["deck:1","deck:2"],activeKeys:["deck:1","deck:2"],wrongKeys:["deck:1"]},complete:false} };
describe("active session checkpoints", () => {
  it("round trips position, visit start, shuffle and wrong-only retry cohort", () => expect(parseCheckpoint(JSON.parse(JSON.stringify(checkpoint)))).toEqual(checkpoint));
  it("rejects malformed records", () => { expect(parseCheckpoint({version:1})).toBeNull(); expect(parseCheckpoint({...checkpoint,markedFlash:{...checkpoint.markedFlash,cycle:{originalKeys:["a"],activeKeys:["a"],wrongKeys:["b"]}}})).toBeNull(); });
  it("retries offline updates only on the same account revision", () => {
    const local={revision:"r2",baseRevision:"r1",dirty:true,checkpoint};
    expect(checkpointDecision(local,{revision:"r1",checkpoint})).toBe("local");
    expect(checkpointDecision(local,{revision:"r3",checkpoint})).toBe("conflict");
    expect(checkpointDecision(local,{revision:"r2",checkpoint})).toBe("cloud");
    expect(checkpointDecision({...local,dirty:false},{revision:"r3",checkpoint})).toBe("cloud");
  });
});
