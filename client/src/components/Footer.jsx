import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#102A43] text-white border-t-4 border-[#D4A64A] mt-auto">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <div className="flex items-center space-x-3 mb-4">
              <img
                src="/static/images/logo-1.jpg"
                alt="Tamilarasu Enterprises Logo"
                className="w-10 h-10 rounded-full object-cover ring-2 ring-[#D4A64A]/70 bg-white"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
              <div>
                <h2 className="text-xl font-bold tracking-wider text-white">TAMILARASU ENTERPRISES</h2>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4A64A]">Global Import &amp; Export</p>
              </div>
            </div>
            <p className="text-slate-300 max-w-md leading-relaxed text-sm">
              Connecting South India&apos;s agricultural heartland with international markets through reliable sourcing, certified quality, and seamless export logistics.
            </p>
            <div className="w-16 h-0.5 bg-[#D4A64A] mt-6 rounded-full" />
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-4 text-[#D4A64A]">Quick Links</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/" className="hover:text-[#5CE0AB] transition-colors">Home</Link></li>
              <li><Link to="/about" className="hover:text-[#5CE0AB] transition-colors">About Us</Link></li>
              <li><Link to="/products" className="hover:text-[#5CE0AB] transition-colors">Products</Link></li>
              <li><Link to="/services" className="hover:text-[#5CE0AB] transition-colors">Services</Link></li>
              <li><Link to="/farmer/login" className="hover:text-[#5CE0AB] transition-colors">Farmer Portal</Link></li>
              <li><Link to="/contact" className="hover:text-[#5CE0AB] transition-colors">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-4 text-[#D4A64A]">Contact</h3>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#16865D] shrink-0 mt-0.5" />
                <span>Uthiramerur, Tamil Nadu, India</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#16865D] shrink-0" />
                <a href="mailto:info@tamilarasuenterprises.com" className="hover:text-[#5CE0AB] transition-colors">
                  info@tamilarasuenterprises.com
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#16865D] shrink-0" />
                <a href="tel:+916383772487" className="hover:text-[#5CE0AB] transition-colors">
                  +91 6383772487
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Tamilarasu Enterprises. All rights reserved.</p>
          <p className="text-slate-400">Import • Export • Agricultural Trading</p>
        </div>
      </div>
    </footer>
  );
}
