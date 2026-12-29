// Every full page loads this. Each part does nothing where its elements are missing. The order counts: the demos listen before the
// page goes to the place in its address, and the bars and the count of the eggs come after that jump. What the stage needs is in shared.ts.
import { startBench } from './bench.ts';
import { startCopyButtons } from './copy.ts';
import { startEggs } from './eggs/start.ts';
import { startEffects } from './effects.ts';
import { startFrames } from './frames.ts';
import { q, startRoute } from './gallery.ts';
import { startGenericLook, startWords } from './headline.ts';
import { startLiveExamples } from './live-examples.ts';
import { startSearchBox } from './search-box.ts';
import { bench } from './shared.ts';
import { startTabRow } from './tab-row.ts';

if (q) startSearchBox(q);
startTabRow();
startFrames();
startRoute();
startCopyButtons();
startWords();
if (bench) startBench(bench);
const eggs = document.querySelector<HTMLDetailsElement>('#eggs');
if (eggs && q) startEggs(eggs, q);
startGenericLook();
startLiveExamples();
startEffects();
