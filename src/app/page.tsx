import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  Utensils,
  ShieldCheck,
} from "lucide-react";
import { Brand, Button, Privacy } from "@/components/ui";
export default function Home() {
  return (
    <main className="landing">
      <header className="row">
        <Brand />
        <nav className="flex items-center gap-6">
          <Link href="#features" className="desktop">
            Features
          </Link>
          <Link href="/login">Sign in</Link>
          <Button asChild variant="outline">
            <Link href="/register">
              Get started <ArrowRight />
            </Link>
          </Button>
        </nav>
      </header>
      <section className="hero">
        <div className="still" />
        <div className="copy">
          <div className="eyebrow">Nutrition first. Lifestyle optional.</div>
          <h1>
            Every nutrient
            <br />
            <em>counts.</em>
          </h1>
          <p>
            Log your meals, understand your nutrients and see how your habits
            change over time.
          </p>
          <div className="flex items-center gap-5 flex-wrap">
            <Button asChild>
              <Link href="/register">
                Create your account <ArrowRight />
              </Link>
            </Button>
            <Link href="/login">Sign in</Link>
          </div>
          <small className="flex items-center gap-2">
            <ShieldCheck /> Private by default
          </small>
        </div>
      </section>
      <section className="three" id="features">
        <article>
          <BookOpen />
          <h2>Daily diary</h2>
          <p>Save recipes and log the portions you eat.</p>
        </article>
        <article>
          <Utensils />
          <h2>Beyond calories</h2>
          <p>Explore macros, vitamins and minerals by meal.</p>
        </article>
        <article>
          <ChartNoAxesCombined />
          <h2>Personal trends</h2>
          <p>Follow your intake, sleep, workouts and water.</p>
        </article>
      </section>
      <footer>
        <Privacy />
      </footer>
    </main>
  );
}
