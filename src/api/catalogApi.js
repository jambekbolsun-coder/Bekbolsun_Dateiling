/* Frontend API abstraction. Swap these methods for real REST endpoints later. */
window.BekApi = {
  async getProducts() {
    await new Promise(r => setTimeout(r, 90));
    return [...window.BEK_PRODUCTS];
  },
  async getProduct(slug) {
    await new Promise(r => setTimeout(r, 60));
    return window.BEK_PRODUCTS.find(x => x.slug === slug) || null;
  },
  async getServices() {
    return [...window.BEK_SERVICES];
  },
  whatsappUrl(message) {
    return `https://wa.me/996508148962?text=${encodeURIComponent(message)}`;
  },
  instagramUrl: 'https://www.instagram.com/bekbolsun.pro/',
  phone: '+996508148962',
};
