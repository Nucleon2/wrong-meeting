import { gateway } from 'ai';
import { gatewayModelCapabilities } from '@ai-sdk/gateway';
for (const m of ['microsoft/mai-voice-2.1-flash','microsoft/mai-voice-2-flash','microsoft/mai-transcribe-2.5','meta/muse-ember']) console.log(m, JSON.stringify(gatewayModelCapabilities(m))?.slice(0, 1500));
console.log(await gateway.getCredits());
