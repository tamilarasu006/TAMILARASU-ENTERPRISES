import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  Globe, ArrowRight, ShieldCheck, Ship, Box, CheckCircle, Award, Leaf,
  Mail, Phone, MapPin, Star, Globe2, Package,
} from 'lucide-react';
import PageTransition from '../components/PageTransition';
import Footer from '../components/Footer';

const API_URL = import.meta.env.VITE_API_URL || '';

const staggerContainer = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } },
};

const FALLBACK_SERVICES = [
  {
    id: 's1',
    title: 'Global Export & Logistics',
    category: 'Trade Operations',
    description: 'End-to-end sea and air freight coordination from Tamil Nadu ports to Middle East, Europe, Asia, and North America.',
    icon: 'ship',
  },
  {
    id: 's2',
    title: 'Direct Farm Sourcing',
    category: 'Procurement',
    description: 'Partnering directly with verified farmers to secure fresh, export-grade agricultural produce with full traceability.',
    icon: 'globe',
  },
  {
    id: 's3',
    title: 'Quality & Compliance',
    category: 'Assurance',
    description: 'Structured inspection aligned with APEDA, FSSAI, ISO 22000, GlobalG.A.P., and Spices Board India standards.',
    icon: 'shield',
  },
  {
    id: 's4',
    title: 'Custom Export Packaging',
    category: 'Fulfilment',
    description: 'Temperature-aware and moisture-resistant packaging tailored to buyer specifications and transit durations.',
    icon: 'package',
  },
];

const getServiceIcon = (iconName = '') => {
  const lower = iconName.toLowerCase();
  if (lower.includes('globe')) return Globe2;
  if (lower.includes('shield')) return ShieldCheck;
  if (lower.includes('package')) return Package;
  if (lower.includes('ship')) return Ship;
  return Star;
};

export default function Home() {
  const { scrollYProgress } = useScroll();
  const heroScale = useTransform(scrollYProgress, [0, 0.2], [1.04, 1]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0.4]);

  const [services, setServices] = useState(FALLBACK_SERVICES);

  useEffect(() => {
    axios
      .get(`${API_URL}/api/services`)
      .then((res) => {
        if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
          setServices(res.data.data.slice(0, 4));
        }
      })
      .catch(() => {
        // Keep clean static corporate fallback if API/DB is unavailable
      });
  }, []);

  const title = 'Connecting Quality Products to Global Markets';
  const titleWords = title.split(' ');

  return (
    <PageTransition>
      <div className="font-sans text-[#263238] bg-[#F2F6F3] -mt-[88px]">
        {/* 1. Hero Section — Navy Blue Identity with Agricultural Imagery */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#102A43]">
          <motion.div
            style={{ scale: heroScale, opacity: heroOpacity }}
            className="absolute inset-0 z-0 overflow-hidden"
          >
            <img
              src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1800&q=80"
              alt="Fresh agricultural export produce"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#102A43]/95 via-[#102A43]/85 to-[#0F4C3A]/75" />
            <div
              className="absolute inset-0 opacity-10"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(212, 166, 74, 0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(212, 166, 74, 0.25) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />
          </motion.div>

          <div className="container mx-auto relative z-20 text-center px-4 pt-28 pb-16">
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              className="inline-flex items-center gap-2 border border-[#D4A64A]/60 bg-[#102A43]/60 backdrop-blur-sm text-[#F4D38A] px-5 py-1.5 rounded-full text-xs font-semibold tracking-[0.2em] uppercase mb-7"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4A64A]" />
              Premium Fresh Produce Export
            </motion.div>

            <motion.h1
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold mb-6 text-white leading-[1.1] max-w-5xl mx-auto"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {titleWords.map((word, i) => (
                <motion.span key={i} variants={fadeUp} className="inline-block mr-2.5 lg:mr-3.5">
                  {word}
                </motion.span>
              ))}
            </motion.h1>

            <div className="w-20 h-0.5 bg-[#D4A64A] mx-auto mb-7 rounded-full" />

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.65 }}
              className="text-lg md:text-xl mb-10 max-w-3xl mx-auto font-normal text-slate-200 leading-relaxed"
            >
              Reliable Import &amp; Export solutions connecting India&apos;s agricultural heartland with international markets.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.8 }}
              className="flex justify-center flex-col sm:flex-row gap-4"
            >
              <Link
                to="/products"
                className="group bg-[#16865D] hover:bg-[#116D4B] text-white font-semibold py-4 px-8 rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center"
              >
                Explore Products
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/contact"
                className="group bg-transparent border-2 border-white/75 hover:border-[#D4A64A] hover:bg-white hover:text-[#102A43] text-white font-semibold py-4 px-8 rounded-full shadow-md transition-all flex items-center justify-center"
              >
                Request Quote
              </Link>
            </motion.div>
          </div>
        </section>

        {/* 2. About Section — Soft Background #F2F6F3 */}
        <section className="py-24 bg-[#F2F6F3]">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <motion.div
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: '-80px' }}
                variants={fadeUp}
              >
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#16865D]">
                  About Tamilarasu Enterprises
                </span>
                <h2 className="text-3xl md:text-4xl font-bold text-[#102A43] mt-3 mb-4 leading-tight">
                  South India&apos;s Trusted Partner for Agricultural Trade
                </h2>
                <div className="gold-divider mb-6" />
                <p className="text-[#263238] leading-relaxed mb-6">
                  Founded in 2024 in Uthiramerur, Tamil Nadu, TAMILARASU ENTERPRISES bridges India&apos;s abundant fresh produce farms and international markets. Starting with premium fruits and spices from South India, we serve global buyers across the Middle East, Europe, Southeast Asia, and beyond.
                </p>
                <div className="flex flex-wrap gap-2.5 mb-8">
                  {['APEDA', 'FSSAI', 'ISO 22000', 'GlobalG.A.P.', 'Spices Board India'].map((cert) => (
                    <span
                      key={cert}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-[#102A43] border border-[#D4A64A]/50 shadow-sm"
                    >
                      <Award className="w-3.5 h-3.5 text-[#D4A64A]" /> {cert}
                    </span>
                  ))}
                </div>
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-[#16865D] hover:text-[#116D4B] font-semibold group"
                >
                  Read Our Full Story
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="grid grid-cols-2 gap-4"
              >
                <div className="bg-white rounded-2xl p-6 border border-[#D9E2DC] shadow-sm">
                  <Leaf className="w-7 h-7 text-[#16865D] mb-3" />
                  <h3 className="font-bold text-[#102A43] mb-1">Direct Sourcing</h3>
                  <p className="text-sm text-[#52606D]">Partnering with verified Tamil Nadu &amp; South Indian growers.</p>
                </div>
                <div className="bg-[#102A43] rounded-2xl p-6 text-white shadow-md">
                  <ShieldCheck className="w-7 h-7 text-[#D4A64A] mb-3" />
                  <h3 className="font-bold mb-1">Quality Assured</h3>
                  <p className="text-sm text-slate-300">Rigorous export grading and food safety compliance.</p>
                </div>
                <div className="bg-white rounded-2xl p-6 border border-[#D9E2DC] shadow-sm col-span-2 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-[#102A43] text-lg">Farmer-to-Port Traceability</h3>
                    <p className="text-sm text-[#52606D] mt-1">Integrated digital portal connecting farmers, procurement, and global buyers.</p>
                  </div>
                  <Link
                    to="/farmer/login"
                    className="shrink-0 px-4 py-2 rounded-lg bg-[#E6F4EE] text-[#16865D] hover:bg-[#16865D] hover:text-white text-xs font-semibold transition-colors"
                  >
                    Farmer Portal
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 3. Products Section — White Background */}
        <section className="py-24 bg-white">
          <div className="container mx-auto px-4">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-80px' }}
              variants={fadeUp}
              className="text-center mb-14"
            >
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#16865D]">Our Catalog</span>
              <h2 className="text-3xl md:text-4xl font-bold text-[#102A43] mt-2 mb-4">Premium Products</h2>
              <div className="gold-divider mx-auto" />
            </motion.div>

            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-50px' }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7"
            >
              {[
                { name: 'Fruits', desc: 'Export-grade tropical & seasonal fruits.', image: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80' },
                { name: 'Vegetables', desc: 'Farm-fresh produce packed for longevity.', image: 'https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?auto=format&fit=crop&w=800&q=80' },
                { name: 'Spices', desc: 'Aromatic South Indian whole & ground spices.', image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80' },
                { name: 'Grains & Pulses', desc: 'Cleaned, graded staples for bulk trade.', image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80' },
              ].map((cat) => (
                <motion.div key={cat.name} variants={fadeUp}>
                  <Link
                    to={`/products?category=${encodeURIComponent(cat.name)}`}
                    className="group flex flex-col h-full bg-white rounded-2xl overflow-hidden border border-[#D9E2DC] shadow-sm hover:shadow-xl hover:border-[#16865D]/40 transition-all duration-300 hover:-translate-y-1.5"
                  >
                    <div className="h-52 relative overflow-hidden bg-[#102A43]">
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/60 via-transparent to-transparent" />
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <h3 className="font-bold text-xl text-[#102A43] mb-1.5">{cat.name}</h3>
                      <p className="text-sm text-[#52606D] mb-5 flex-1">{cat.desc}</p>
                      <span className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-xl bg-[#16865D] group-hover:bg-[#116D4B] text-white text-sm font-semibold transition-colors">
                        View Catalog <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* 4. Services Section — Soft Background #F2F6F3 */}
        <section className="py-24 bg-[#F2F6F3]">
          <div className="container mx-auto px-4 max-w-6xl">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-80px' }}
              variants={fadeUp}
              className="text-center mb-14"
            >
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#16865D]">What We Do</span>
              <h2 className="text-3xl md:text-4xl font-bold text-[#102A43] mt-2 mb-4">Import &amp; Export Services</h2>
              <div className="gold-divider mx-auto" />
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {services.map((svc) => {
                const Icon = getServiceIcon(svc.icon);
                return (
                  <motion.div
                    key={svc.id}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    variants={fadeUp}
                    className="bg-white rounded-2xl p-7 border border-[#D9E2DC] shadow-sm hover:shadow-lg hover:border-[#16865D]/40 transition-all flex items-start gap-5 group"
                  >
                    <div className="w-14 h-14 rounded-xl bg-[#E6F4EE] text-[#16865D] flex items-center justify-center shrink-0 group-hover:bg-[#16865D] group-hover:text-white transition-colors">
                      <Icon className="w-7 h-7" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A64A]">{svc.category}</span>
                      <h3 className="text-xl font-bold text-[#102A43] mt-0.5 mb-2">{svc.title}</h3>
                      <p className="text-sm text-[#263238] leading-relaxed">{svc.description}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="text-center mt-10">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#102A43] hover:bg-[#0B1F33] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                Explore All Services <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 5. Business Statistics Band — Deep Navy #102A43 (Real verifiable company facts) */}
        <section className="py-16 bg-[#102A43] text-white border-y border-[#D4A64A]/30">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
              {[
                { value: '2024', label: 'Year Established' },
                { value: '18+', label: 'Export Destinations' },
                { value: '5', label: 'Quality Standards' },
                { value: '4', label: 'Core Produce Categories' },
              ].map((stat) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="p-4"
                >
                  <div className="text-4xl md:text-5xl font-extrabold text-[#5CE0AB] tracking-tight">{stat.value}</div>
                  <div className="w-10 h-0.5 bg-[#D4A64A] mx-auto my-3 rounded-full" />
                  <p className="text-sm font-medium text-slate-200 uppercase tracking-wider">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Global Footprint — White Background */}
        <section className="py-24 bg-white overflow-hidden">
          <div className="container mx-auto px-4">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-80px' }}
              variants={fadeUp}
              className="text-center mb-14"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-[#102A43] mb-4 flex items-center justify-center">
                <Globe className="mr-3 text-[#16865D] w-9 h-9" /> Global Footprint
              </h2>
              <div className="gold-divider mx-auto" />
            </motion.div>

            <div className="relative max-w-5xl mx-auto bg-[#F2F6F3] rounded-3xl p-8 md:p-12 border border-[#D9E2DC] shadow-sm overflow-hidden">
              <div
                className="absolute inset-0 opacity-10"
                style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #102A43 1px, transparent 0)', backgroundSize: '30px 30px' }}
              />
              <div className="relative z-10 grid md:grid-cols-2 gap-10 items-center">
                <div>
                  <h3 className="text-2xl font-bold mb-4 text-[#102A43]">From India to the World</h3>
                  <p className="text-[#263238] mb-6 leading-relaxed">
                    We have established a robust logistics network connecting South Indian farms directly to major global hubs. Our supply chain ensures freshness, quality, and timely delivery across continents.
                  </p>
                  <ul className="space-y-3.5">
                    {[
                      'Middle East (UAE, Saudi Arabia, Qatar)',
                      'Europe (UK, Germany, France)',
                      'Southeast Asia (Singapore, Malaysia)',
                      'North America & Australia',
                    ].map((region) => (
                      <li key={region} className="flex items-center text-[#263238] font-medium text-sm">
                        <CheckCircle className="w-5 h-5 text-[#16865D] mr-3 shrink-0" />
                        {region}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="relative h-60 md:h-full min-h-[260px] flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <motion.div
                      animate={{ scale: [1, 1.25, 1], opacity: [0.6, 1, 0.6] }}
                      transition={{ repeat: Infinity, duration: 2.2 }}
                      className="absolute w-4 h-4 bg-[#102A43] rounded-full z-20 left-1/4 ring-4 ring-[#D4A64A]/40"
                    />
                    <svg className="absolute w-full h-full z-10" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <motion.path
                        d="M 25 50 Q 50 18 75 50"
                        fill="transparent"
                        stroke="#16865D"
                        strokeWidth="1.8"
                        strokeDasharray="2.5,2.5"
                        initial={{ pathLength: 0 }}
                        whileInView={{ pathLength: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.4, ease: 'easeInOut' }}
                      />
                    </svg>
                    <motion.div
                      initial={{ scale: 0 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: 1.2, type: 'spring' }}
                      className="absolute w-6 h-6 bg-[#16865D] rounded-full z-20 right-1/4 border-4 border-white shadow-lg"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Export Journey — White alternating soft cards */}
        <section className="py-24 bg-[#F2F6F3] overflow-hidden">
          <div className="container mx-auto px-4 max-w-6xl">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              variants={fadeUp}
              className="text-center mb-16"
            >
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#16865D]">How We Work</span>
              <h2 className="text-3xl md:text-4xl font-bold text-[#102A43] mt-2 mb-4">The Export Journey</h2>
              <div className="gold-divider mx-auto" />
            </motion.div>

            <div className="relative">
              <div className="hidden lg:block absolute top-1/2 left-0 right-0 h-0.5 bg-[#D4A64A]/40 -translate-y-1/2 z-0" />
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-7 relative z-10"
              >
                {[
                  { step: '01', title: 'Product Sourcing', desc: 'Directly from trusted farms', icon: Box },
                  { step: '02', title: 'Quality Check', desc: 'Rigorous inspection standards', icon: ShieldCheck },
                  { step: '03', title: 'Custom Packaging', desc: 'Export-grade materials', icon: Package },
                  { step: '04', title: 'Global Delivery', desc: 'Timely international shipping', icon: Ship },
                ].map((item) => (
                  <motion.div
                    key={item.step}
                    variants={fadeUp}
                    className="bg-white p-7 rounded-2xl shadow-sm border border-[#D9E2DC] text-center group hover:border-[#D4A64A] hover:shadow-lg transition-all"
                  >
                    <div className="w-16 h-16 mx-auto bg-[#F2F6F3] text-[#102A43] rounded-full flex items-center justify-center mb-5 group-hover:bg-[#102A43] group-hover:text-white transition-colors">
                      <item.icon className="w-7 h-7" />
                    </div>
                    <div className="text-xs font-bold text-[#16865D] mb-2 tracking-[0.2em]">STEP {item.step}</div>
                    <h3 className="font-bold text-lg mb-2 text-[#102A43]">{item.title}</h3>
                    <p className="text-sm text-[#52606D]">{item.desc}</p>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        {/* 8. Contact Section — White Background */}
        <section className="py-24 bg-white">
          <div className="container mx-auto px-4 max-w-5xl">
            <div className="bg-[#F2F6F3] rounded-3xl p-8 md:p-12 border border-[#D9E2DC] shadow-sm grid md:grid-cols-2 gap-10 items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#16865D]">Partner With Us</span>
                <h2 className="text-3xl font-bold text-[#102A43] mt-2 mb-4">Ready to Source From India?</h2>
                <div className="gold-divider mb-5" />
                <p className="text-[#263238] text-sm leading-relaxed mb-6">
                  Share your product specifications, volume requirements, or destination port. Our trade team responds promptly with tailored quotations.
                </p>
                <div className="space-y-3 text-sm text-[#263238]">
                  <p className="flex items-center gap-2.5"><MapPin className="w-4 h-4 text-[#16865D]" /> Uthiramerur, Tamil Nadu, India</p>
                  <p className="flex items-center gap-2.5"><Mail className="w-4 h-4 text-[#16865D]" /> info@tamilarasuenterprises.com</p>
                  <p className="flex items-center gap-2.5"><Phone className="w-4 h-4 text-[#16865D]" /> +91 6383772487</p>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-8 border border-[#D9E2DC] shadow-sm text-center flex flex-col justify-center">
                <h3 className="text-xl font-bold text-[#102A43] mb-2">Start a Business Inquiry</h3>
                <p className="text-sm text-[#52606D] mb-6">Direct B2B quotations for bulk export orders and custom packaging.</p>
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-2 w-full bg-[#16865D] hover:bg-[#116D4B] text-white font-semibold py-3.5 px-6 rounded-xl shadow-md hover:shadow-lg transition-all"
                >
                  Contact Our Trade Team <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/products"
                  className="mt-3 inline-flex items-center justify-center gap-2 w-full bg-white border border-[#102A43] text-[#102A43] hover:bg-[#102A43] hover:text-white font-semibold py-3 px-6 rounded-xl transition-all text-sm"
                >
                  Browse Product Catalog
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Footer */}
        <Footer />
      </div>
    </PageTransition>
  );
}
