import Link from '../../../components/ui/Link.jsx';
import NeighbourhoodScene from '../components/NeighbourhoodScene.jsx';
import MotionArtwork from '../../../components/ui/MotionArtwork.jsx';
import PublicHeader from '../components/PublicHeader.jsx';
import ServicesSection from '../components/ServicesSection.jsx';
import useLandingReveal from '../hooks/useLandingReveal.js';
import { House, ArrowUpRight, ShieldCheck, Wrench, Users, ArrowRight, Check, KeyRound, ClipboardCheck, Handshake } from 'lucide-react';

const steps = [
    [Wrench, '01', 'Tell us what you need', 'Describe the job, choose a category and share your preferred time.'],
    [ShieldCheck, '02', 'Compare your options', 'Compare scope, exclusions, duration and proposed prices from eligible providers. You choose what works for you.'],
    [Check, '03', 'Get it done, with confidence', 'Track progress, record cash payment and share your experience.'],
];
const questions = [
    ['Who can join SocietyOS?', 'Residents join their society. Providers create a business profile, choose their services and request society verification. Administrator accounts are assigned through platform administration.'],
    ['How do payments work?', 'You pay the provider in cash outside the website. SocietyOS records the reported and confirmed status; it does not transfer money.'],
    ['What does verified mean?', 'An authorized reviewer has approved the provider for that society. Verification is not a guarantee of service quality or personal safety.'],
    ['Do campaigns guarantee a discount?', 'No. Prices and any discounts come from actual provider offers. Joining a campaign does not automatically book a service.'],
    ['How do I create an account?', 'Residents select a society at signup. After membership approval, they can choose their house or unit in Profile. Providers upload a private CNIC image (JPEG or PNG, up to 5 MB) at signup, then choose categories in Profile and request society registration from Coverage & verification.'],
    ['Why can I not see requests as a provider?', 'You need an active account, the matching service category, availability and verified eligibility in the relevant society.'],
    ['How do I recover my password?', 'Contact your Platform Super Admin for identity verification and a one-time recovery token. Use that token on the reset password page within 15 minutes.'],
    ['How do I report a problem?', 'Sign in as a resident and open Complaints in your workspace. Your society team can respond and escalate the issue.'],
    ['Who can see request attachments?', 'After publishing a request, you can add JPEG, PNG or PDF files up to 5 MB, or MP4/WebM video up to 25 MB. Evidence is available to you and eligible verified providers preparing quotations; after booking, only your selected verified provider retains access. Administrators cannot view request attachments. Provider verification documents have a separate authorized-reviewer policy.'],
];

export default function Home() {
    const reveal = useLandingReveal();
    return <div ref={reveal} className="public-shell landing-page">
        <PublicHeader/>
        <main>
            <section className="hero container">
                <div className="hero-copy-block">
                    <div className="eyebrow"><span className="dot"/> BUILT AROUND YOUR COMMUNITY</div>
                    <h1>Good neighbours.<br/>Great services.<br/><span>One place.</span></h1>
                    <p className="hero-copy">From a dripping tap to a community-wide clean-up. Find trusted local professionals and get things done, together.</p>
                    <div className="actions hero-actions"><Link href="/register" className="button">Find your next service <ArrowRight size={18}/></Link><a href="#how" className="button secondary">See how it works <ArrowUpRight size={17}/></a></div>
                    <div className="hero-assurance"><ShieldCheck size={20}/><span>Society-approved providers</span><span className="divider"/><span>You choose. You stay in control.</span></div>
                </div>
                <NeighbourhoodScene/>
            </section>
            <ServicesSection/>
            <section className="container section" id="how">
                <div className="section-heading"><div><p className="section-kicker">LESS CHASING. MORE LIVING.</p><h2>From “who can help?”<br/>to “all sorted.”</h2></div><p>A clear process, from your first request<br/>to the final finishing touch.</p></div>
                <div className="step-grid">{steps.map(([Icon, number, title, body]) => <article className="step-card" key={number}><div className="step-top"><span className="step-number">{number}</span><span className="round-icon green dimensional-icon"><Icon size={36} strokeWidth={1.7}/></span></div><h3>{title}</h3><p>{body}</p></article>)}</div>
            </section>
            <section className="container" id="community">
                <div className="community-band">
                    <MotionArtwork className="community-art" aria-hidden="true"><img src="/theme/neighbourhood.png" alt="" loading="lazy" draggable={false}/><span className="community-orbit-icon"><Users size={42}/></span></MotionArtwork>
                    <div className="community-copy"><p className="section-kicker">THE POWER OF WE</p><h2>One neighbourhood.<br/>Shared possibilities.</h2><p>Join neighbours who need the same service. Your society brings demand together, and providers make real offers. Participation is always your choice.</p><Link href="/register" className="button">Explore community campaigns <ArrowRight size={18}/></Link></div>
                </div>
            </section>
            <section className="container section landing-about" id="about" aria-labelledby="about-title"><div className="landing-about-panel"><div className="landing-about-copy"><p className="section-kicker">ABOUT SOCIETYOS</p><h2 id="about-title">One platform.<br/>A stronger community.</h2><p>SocietyOS brings residents, local service providers and society teams together. Find help for everyday jobs, compare real offers and keep the work connected to your community.</p><p>Cash payments happen directly with your provider. SocietyOS keeps a record of the reported and confirmed payment status.</p></div><div className="landing-principles">{[
                [ShieldCheck, 'Society-managed access', 'Your society reviews provider eligibility and resident membership.'],
                [Handshake, 'Your home. Your choice.', 'Compare quotations and choose the provider and scope that suit you.'],
                [ClipboardCheck, 'Keep the details together', 'Track bookings, join voluntary campaigns and review completed work.'],
            ].map(([Icon, title, body]) => <article key={title}><span className="round-icon green dimensional-icon"><Icon size={23} aria-hidden="true"/></span><div><h3>{title}</h3><p>{body}</p></div></article>)}</div></div></section>
            <section className="container section faq landing-help" id="help" aria-labelledby="help-title"><div className="faq-heading"><p className="section-kicker">A LITTLE HELP, CLOSE BY</p><h2 id="help-title">How can we help?</h2><p>Answers to the everyday questions, from getting started to getting the job done.</p><div className="landing-help-actions"><Link href="/forgot-password" className="button secondary"><KeyRound size={17} aria-hidden="true"/>Account recovery</Link><Link href="/login" className="text-link">Sign in<ArrowRight size={16} aria-hidden="true"/></Link></div></div><div className="faq-list">{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
        </main>
        <footer className="container footer public-footer"><Link href="/" className="brand"><span className="brand-icon"><House size={22}/></span>Society<span>OS</span></Link><p>Trusted services. Stronger communities.</p><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/register?role=PROVIDER">Become a provider <ArrowUpRight size={14}/></Link></div></footer>
    </div>;
}
