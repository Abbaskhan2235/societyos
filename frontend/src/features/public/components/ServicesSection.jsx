import { Droplets, Zap, Wind, Paintbrush, Bug, Hammer, Wrench } from 'lucide-react';
import { usePublicOptions } from '../hooks.js';
import ServiceTile from './ServiceTile.jsx';

const icons = { Plumbing: Droplets, Electrical: Zap, 'AC maintenance': Wind, Cleaning: Paintbrush, 'Pest control': Bug, Carpentry: Hammer };
const descriptions = {
    Plumbing: 'Help with leaks, taps, drains and water fittings.',
    Electrical: 'Inspection and repairs for everyday electrical issues.',
    'AC maintenance': 'Cleaning, servicing and care for your air conditioner.',
    Cleaning: 'A helping hand for your home and shared spaces.',
    'Pest control': 'Compare treatment plans, their scope and precautions.',
    Carpentry: 'Repairs and fitting work for doors, furniture and fixtures.',
};
export default function ServicesSection() {
    const { options, error, refresh } = usePublicOptions();
    return <section className="container section landing-services" id="services" aria-labelledby="services-title">
        <div className="section-heading"><div><p className="section-kicker">LOCAL SKILLS. EVERYDAY SOLUTIONS.</p><h2 id="services-title">The right help,<br/>close to home.</h2></div><p>Explore available services, then compare quotations<br/>from providers approved for your society.</p></div>
        {error && <div className="alert error" role="alert">{error}<button type="button" className="text-link" onClick={refresh}>Retry loading services</button></div>}
        {!options && !error && <p role="status">Loading service categories...</p>}
        <div className="service-icons">{options?.categories.map(category => <ServiceTile key={category.id} icon={icons[category.name] || Wrench} label={category.name} description={descriptions[category.name] || 'Describe your job and compare the scope and price offered by eligible providers.'}/>)}</div>
        {options && !options.categories.length && <p className="landing-services-empty">No service categories are currently available.</p>}
    </section>;
}
