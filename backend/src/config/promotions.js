// Lịch khuyến mãi. Sửa file này rồi khởi động lại backend.
// Thời gian theo giờ Việt Nam. discounts: slug sản phẩm -> % giảm. brands: hãng -> % giảm.
// Mức theo sản phẩm được ưu tiên hơn mức theo hãng. Giá gốc trong database không bị thay đổi.
module.exports = [
    {
        id: 'black-friday-2026',
        name: 'Black Friday kéo dài',
        headline: 'Giảm đến 40%',
        start: '2026-11-20T00:00:00+07:00',
        end: '2026-12-06T23:59:59+07:00',
        discounts: {
            'jordan-1-retro-high-og': 20,
            'nike-air-max-270': 30,
            'nike-air-force-1': 15,
            'adidas-ultraboost-22': 40,
            'adidas-samba-og': 10,
            'yeezy-boost-350-v2': 25,
            'vans-old-skool': 30,
            'converse-chuck-70': 20,
            'puma-suede-classic': 35,
            'puma-speedcat': 15,
            'new-balance-574': 25,
            'air-jordan-4': 15,
            'asics-gel-1130': 20,
            'hoka-bondi-6': 30,
            'dr-martens-1460': 20
        }
    },
    {
        id: 'sale-12-12-2026',
        name: 'Sale 12.12',
        headline: 'Giảm đến 25%',
        start: '2026-12-07T00:00:00+07:00',
        end: '2026-12-13T23:59:59+07:00',
        brands: { Vans: 20, Converse: 20, Puma: 25 }
    },
    {
        id: 'giang-sinh-2026',
        name: 'Quà Giáng sinh',
        headline: 'Giảm đến 20%',
        start: '2026-12-14T00:00:00+07:00',
        end: '2026-12-26T23:59:59+07:00',
        brands: { Nike: 10, Adidas: 15, 'New Balance': 20 }
    },
    {
        id: 'nam-moi-2027',
        name: 'Chào năm mới 2027',
        headline: 'Giảm 10% nhiều mẫu',
        start: '2026-12-27T00:00:00+07:00',
        end: '2027-01-03T23:59:59+07:00',
        brands: { Nike: 10, Adidas: 10, Vans: 10, Converse: 10, Puma: 10, 'New Balance': 10, Asics: 10 }
    },
    {
        id: 'tet-2027',
        name: 'Sắm Tết Đinh Mùi',
        headline: 'Giảm đến 20%',
        start: '2027-01-18T00:00:00+07:00',
        end: '2027-02-04T23:59:59+07:00',
        brands: { Nike: 15, Adidas: 15, 'New Balance': 20, Puma: 10 }
    }
];
