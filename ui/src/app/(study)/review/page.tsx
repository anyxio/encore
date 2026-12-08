import ReviewApp from "@/components/review/ReviewApp";
import { loadAudioManifest } from "@/lib/audioManifest";
import { loadCoverage, loadSentences, studyCardsFromSentences } from "@/lib/data";
import "./review.css";

// Due review. The slim card list and the audio manifest are read at build time;
// all scheduling state lives in the browser (lib/srs).
export default async function ReviewPage() {
  const [sentences, coverage, audio] = await Promise.all([loadSentences(), loadCoverage(), loadAudioManifest()]);

  const domainZh: Record<string, string> = {};
  for (const [key, info] of Object.entries(coverage.perDomain)) {
    domainZh[key] = info.zh;
  }

  return <ReviewApp cards={studyCardsFromSentences(sentences)} domainZh={domainZh} sentenceAudio={audio.sentences} />;
}
