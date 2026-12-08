import FilterBar from "@/components/layout/FilterBar";
import { domainsFromCoverage, loadCoverage } from "@/lib/data";
import "./study.css";

// Route group for the study modes (/ , /review, /listen, /dictation, /cloze,
// /collocation): they all sit under the shared top filter. The reference pages
// (/graph, /coverage) live outside this group and get no filter.
export default async function StudyLayout({ children }: { children: React.ReactNode }) {
  const coverage = await loadCoverage();
  return (
    <>
      <FilterBar domains={domainsFromCoverage(coverage)} />
      {children}
    </>
  );
}
