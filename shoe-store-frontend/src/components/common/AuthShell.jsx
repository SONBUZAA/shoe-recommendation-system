import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../../config/api';
import Logo from './Logo';
import { imageUrl } from '../../utils/imageUrl';

// Vị trí các ảnh giày bay lơ lửng
const SPOTS = [
    { className: 'top-0 left-4 w-44 -rotate-6', delay: '0s' },
    { className: 'top-12 right-6 w-36 rotate-6', delay: '-2s' },
    { className: 'bottom-0 left-1/3 w-40 rotate-3', delay: '-4s' }
];

// Khung chung của các trang đăng nhập: nền sáng chuyển màu, ảnh giày và thẻ chứa form
export default function AuthShell({ badge, title, subtitle, children }) {
    const [photos, setPhotos] = useState([]);

    useEffect(() => {
        axios.get(`${API_URL}/products/variants`)
            .then((res) => setPhotos(res.data.data.slice(0, SPOTS.length)))
            .catch((error) => console.warn('Không tải được ảnh trang đăng nhập:', error.message));
    }, []);

    return (
        <div className="auth-bg relative min-h-screen overflow-hidden text-slate-900">
            <span className="auth-blob w-80 h-80 -top-20 -left-20 bg-yellow-300" />
            <span className="auth-blob w-96 h-96 -bottom-32 -right-24 bg-pink-400" style={{ animationDelay: '-6s' }} />
            <span className="auth-blob w-64 h-64 top-1/3 left-1/2 bg-cyan-300" style={{ animationDelay: '-11s' }} />

            <div className="relative min-h-screen max-w-6xl mx-auto px-4 py-8 grid content-center lg:grid-cols-2 gap-8 lg:gap-10 items-center">
                <div className="text-center lg:text-left">
                    <Link to="/" className="inline-flex">
                        <Logo size="w-14 h-14" textClass="text-3xl" />
                    </Link>
                    <p className="mt-4 lg:mt-6 mx-auto lg:mx-0 w-fit bg-white/70 backdrop-blur rounded-full px-4 py-1.5 text-sm font-bold">{badge}</p>
                    <h1 key={title} className="page-enter mt-4 text-4xl md:text-6xl font-bold leading-tight">{title}</h1>
                    <p className="mt-4 text-slate-700 text-lg max-w-md mx-auto lg:mx-0">{subtitle}</p>

                    <div className="relative hidden lg:block h-72 mt-8">
                        {photos.map((photo, i) => (
                            <div key={photo.id} className={`auth-float absolute ${SPOTS[i].className}`} style={{ animationDelay: SPOTS[i].delay }}>
                                <img src={imageUrl(photo.image)} alt={photo.name} className="w-full aspect-square object-cover rounded-3xl border-4 border-white shadow-2xl" />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="page-enter w-full max-w-md mx-auto bg-white/85 backdrop-blur-xl border border-white rounded-3xl shadow-2xl p-6 md:p-8">
                    {children}
                </div>
            </div>
        </div>
    );
}
