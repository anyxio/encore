import PracticeApp from "@/components/practice/PracticeApp";
import { loadAudioManifest } from "@/lib/audioManifest";
import { domainZhFromCoverage, loadCoverage } from "@/lib/data";
import "../practice/practice.css";

// 搭配纠错. The page carries no sentence data: the app fetches the ids of the
// current filter, then one sentence at a time (lib/practice/api).
export default async function CollocationPage() {
  const [coverage, audio] = await Promise.all([loadCoverage(), loadAudioManifest()]);
  return <PracticeApp mode="collocation" domainZh={domainZhFromCoverage(coverage)} audio={audio} />;
}
