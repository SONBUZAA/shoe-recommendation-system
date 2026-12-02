import { useEffect, useRef, useState } from 'react';

// Hiện dần phần tử khi cuộn tới
export default function Reveal({ children, delay = 0, className = '' }) {
    const ref = useRef(null);
    const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');

    useEffect(() => {
        if (shown) return undefined;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) setShown(true);
        }, { rootMargin: '0px 0px -40px 0px' });
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [shown]);

    return (
        <div ref={ref} className={`reveal ${shown ? 'reveal-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
            {children}
        </div>
    );
}
