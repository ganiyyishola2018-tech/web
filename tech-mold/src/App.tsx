import { Hero } from "./components/Hero";
import { Sections } from "./components/Sections";

export default function App() {
  return (
    <>
      <main><Hero /><Sections /></main>
      <footer><span>Tech Mold</span><a href="#top" className="link">Back to top</a></footer>
    </>
  );
}
