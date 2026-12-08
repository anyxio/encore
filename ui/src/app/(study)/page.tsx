import StudyFlow from "@/components/StudyFlow";
import { voicesOf } from "@/lib/audio";
import { loadAudioManifest } from "@/lib/audioManifest";
import { domainZhFromCoverage, loadCoverage, loadSentences } from "@/lib/data";
import { studyIndexFromSentences } from "@/lib/studyIndex";

// 句卡流. The page ships the sentence ids with their level and difficulty
// (lib/studyIndex) and the first card — no other sentence text. Every other
// card, and every word entry, is fetched when it is shown.
export default async function Home() {
  const [sentences, coverage, audio] = await Promise.all([loadSentences(), loadCoverage(), loadAudioManifest()]);

  const first = sentences[0] ?? null;

  return (
    <main>
      <StudyFlow
        index={studyIndexFromSentences(sentences)}
        initial={first ? { sentence: first, voices: voicesOf(audio.sentences[first.id]) } : null}
        domainZh={domainZhFromCoverage(coverage)}
      />
    </main>
  );
}
