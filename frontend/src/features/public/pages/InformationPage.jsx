import { ShieldCheck, FileText } from 'lucide-react';

export default function InformationPage({ kind }) {
    const privacy = kind === 'privacy';
    const PageIcon = privacy ? ShieldCheck : FileText;
    return <main className={`container section information-page information-${kind}`}>
        <header className="information-header"><span className="round-icon green dimensional-icon information-page-icon"><PageIcon size={32} strokeWidth={1.7}/></span><p className="section-kicker">SOCIETYOS</p><h1>{privacy ? 'Privacy notice' : 'Terms of use'}</h1></header>
        <div className="information-content"><div className="panel narrow information-prose"><p className="section-kicker">DEVELOPMENT NOTICE</p><p>This is a development placeholder. Final policies must be approved before a pilot or production launch.</p><p>SocietyOS stores account details, society membership and service activity. Access follows account roles, ownership and society permissions. Cash changes hands outside the platform. Do not submit identity documents to this development instance.</p></div></div>
    </main>;
}
