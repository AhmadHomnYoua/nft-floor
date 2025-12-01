// Moralis API Key
const MORALIS_API_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6Ijg3NjZmMDY1LWI2M2QtNDY3ZS04YTIwLTFmOTFkNTNiMTYxNyIsIm9yZ0lkIjoiNDgzOTY2IiwidXNlcklkIjoiNDk3OTEyIiwidHlwZUlkIjoiM2RkYmQ2NzItN2U0OS00YjYyLTg3MDEtMjQxYTNmNjcwMDg1IiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3NjQ1ODAxNjgsImV4cCI6NDkyMDM0MDE2OH0.0tL8ZPZGWEjepknytU6dMX-MI6K8qAYT_spQpvxzz5M';

// NFT 集合配置
const nftCollections = [
    // ETH Collections
    { 
        name: "Bored Ape Yacht Club", 
        address: "0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D", 
        chain: "0x1", 
        type: "evm",
        image: "./images/bayc.jpg"
    },
    { 
        name: "CryptoPunks", 
        address: "0xb47e3cd837dDF8e4c57F05d70Ab865de6e193BBB", 
        chain: "0x1", 
        type: "evm",
        image: "./images/punks.jpg"
    },
    { 
        name: "Pudgy Penguins", 
        address: "0xBd3531dA5CF5857e7CfAA92426877b022e612cf8", 
        chain: "0x1", 
        type: "evm",
        image: "./images/pengu.jpg"
    },
    { 
        name: "LaserCat NFT", 
        address: "0x08BA8CBbefa64Aaf9DF25e57fE3f15eCC277Af74", 
        chain: "0x1", 
        type: "evm",
        image: "./images/Laser.jpg"
    },
    
    // Solana Collections
    { 
        name: "1000X GEM", 
        symbol: "1000x_gem", 
        type: "solana",
        image: "./images/1000xGEM.jpg"
    },
    { 
        name: "DeGods", 
        symbol: "degods", 
        type: "solana",
        image: "./images/Degods.jpg"
    },
    { 
        name: "Mad Lads", 
        symbol: "mad_lads", 
        type: "solana",
        image: "./images/Mad Lads.jpg"
    }
];

// 加密货币汇率缓存
let cryptoRates = {
    eth: null,
    sol: null
};

// 获取加密货币汇率 (CoinGecko API)
async function fetchCryptoPrices() {
    try {
        const url = 'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,solana&vs_currencies=usd';
        console.log('[汇率请求] CoinGecko:', url);
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('[汇率数据] CoinGecko:', JSON.stringify(data, null, 2));
        
        cryptoRates.eth = parseFloat(data.ethereum?.usd || 0);
        cryptoRates.sol = parseFloat(data.solana?.usd || 0);
        
        console.log(`[汇率] ETH: $${cryptoRates.eth}, SOL: $${cryptoRates.sol}`);
        
        return { eth: cryptoRates.eth, sol: cryptoRates.sol };
    } catch (error) {
        console.error('[汇率错误]:', error);
        // 使用默认汇率作为后备
        cryptoRates.eth = 3000; // 默认值
        cryptoRates.sol = 100;  // 默认值
        return { eth: cryptoRates.eth, sol: cryptoRates.sol };
    }
}

// 获取地板价
async function fetchFloorPrice(collection) {
    let url;
    let response;
    
    try {
        if (collection.type === 'evm') {
            // ETH 链 API - 使用 Moralis v2.2 floor-price 接口
            url = `https://deep-index.moralis.io/api/v2.2/nft/${collection.address}/floor-price?chain=eth`;
            
            console.log(`[请求] ${collection.name}:`, url);
            
            response = await fetch(url, {
                method: 'GET',
                headers: {
                    'X-API-Key': MORALIS_API_KEY,
                    'Accept': 'application/json'
                }
            });
            
            console.log(`[响应] ${collection.name}:`, {
                status: response.status,
                statusText: response.statusText
            });
            
            if (!response.ok) {
                if (response.status === 404) {
                    console.log(`[数据] ${collection.name}: 404 - 无数据`);
                    return { price: null, currency: 'ETH', error: '无数据' };
                }
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log(`[数据] ${collection.name}:`, JSON.stringify(data, null, 2));
            
            // EVM v2.2 API 返回格式: { floor_price: "123.45", floor_price_usd: "...", ... }
            let price = null;
            if (data.floor_price !== null && data.floor_price !== undefined) {
                price = parseFloat(data.floor_price);
            } else {
                console.log(`[数据] ${collection.name}: floor_price 为 null`);
                return { price: null, currency: 'ETH', error: '无数据' };
            }
            
            // 如果解析后的价格为 null 或 NaN，返回无数据
            if (price === null || isNaN(price)) {
                return { price: null, currency: 'ETH', error: '无数据' };
            }
            
            return { price, currency: 'ETH', error: null };
            
        } else if (collection.type === 'solana') {
            // Solana 链 API - 使用 Magic Eden API (通过 CORS 代理)
            const magicEdenUrl = `https://api-mainnet.magiceden.dev/v2/collections/${collection.symbol}/stats`;
            url = `https://corsproxy.io/?${encodeURIComponent(magicEdenUrl)}`;
            
            console.log(`[请求] ${collection.name}:`, url);
            console.log(`[原始 URL] ${collection.name}:`, magicEdenUrl);
            
            response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            console.log(`[响应] ${collection.name}:`, {
                status: response.status,
                statusText: response.statusText
            });
            
            if (!response.ok) {
                if (response.status === 404) {
                    console.log(`[数据] ${collection.name}: 404 - 无数据`);
                    return { price: null, currency: 'SOL', error: '无数据' };
                }
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log(`[数据] ${collection.name}:`, JSON.stringify(data, null, 2));
            
            // Magic Eden API 返回格式: { floorPrice: 1234567890, ... }
            // 注意：价格单位是 Lamports (1 SOL = 1,000,000,000 Lamports)
            let price = null;
            if (data.floorPrice !== null && data.floorPrice !== undefined) {
                // 将 Lamports 转换为 SOL
                const priceInLamports = parseFloat(data.floorPrice);
                price = priceInLamports / 1000000000; // 除以 1,000,000,000
                console.log(`[转换] ${collection.name}: ${priceInLamports} Lamports = ${price} SOL`);
            } else {
                console.log(`[数据] ${collection.name}: floorPrice 为 null 或 undefined`);
                return { price: null, currency: 'SOL', error: '无数据' };
            }
            
            // 如果解析后的价格为 null 或 NaN，返回无数据
            if (price === null || isNaN(price)) {
                return { price: null, currency: 'SOL', error: '无数据' };
            }
            
            return { price, currency: 'SOL', error: null };
            
        } else {
            throw new Error('不支持的链类型');
        }
        
    } catch (error) {
        console.error(`[错误] ${collection.name}:`, error);
        return { 
            price: null, 
            currency: collection.type === 'evm' ? 'ETH' : 'SOL', 
            error: error.message || '请求失败'
        };
    }
}

// 渲染 NFT 卡片
function renderNFTCard(collection, priceData) {
    const card = document.createElement('div');
    card.className = 'nft-card';
    
    const chainIcon = collection.type === 'evm' ? '💎' : '⚡️';
    const currency = priceData.currency;
    
    let priceDisplay = 'N/A';
    let originalPriceDisplay = '';
    let usdPriceDisplay = 'N/A';
    let statusClass = 'error';
    let statusText = '无数据';
    
    if (priceData.error) {
        statusText = priceData.error;
    } else if (priceData.price !== null && priceData.price !== undefined && !isNaN(priceData.price)) {
        // 原币种价格
        priceDisplay = priceData.price.toFixed(4);
        originalPriceDisplay = `${priceDisplay} ${currency}`;
        
        // 计算 USD 价格
        const rate = currency === 'ETH' ? cryptoRates.eth : cryptoRates.sol;
        if (rate && rate > 0) {
            const usdPrice = priceData.price * rate;
            usdPriceDisplay = `$${usdPrice.toFixed(2)}`;
        } else {
            usdPriceDisplay = 'N/A';
        }
        
        statusClass = 'success';
        statusText = '数据已更新';
    } else {
        statusText = '无数据';
    }
    
    // 使用本地图片路径
    const imagePath = collection.image || '';
    const imageHtml = imagePath
        ? `<div class="nft-image-container">
             <img src="${imagePath}" alt="${collection.name}" class="nft-image" onerror="this.style.display='none'; this.parentElement.innerHTML='<div class=\\'nft-image-placeholder\\'>${chainIcon}</div>';">
           </div>`
        : `<div class="nft-image-placeholder">${chainIcon}</div>`;
    
    card.innerHTML = `
        ${imageHtml}
        <div class="nft-header">
            <div class="nft-name">${collection.name}</div>
            <div class="chain-icon">${chainIcon}</div>
        </div>
        <div class="nft-price-container">
            <div class="nft-price-usd">${usdPriceDisplay}</div>
            <div class="nft-price-original">${originalPriceDisplay || 'N/A'}</div>
        </div>
        <div class="nft-status ${statusClass}">${statusText}</div>
    `;
    
    return card;
}

// 加载所有 NFT 数据
async function loadAllNFTs() {
    const grid = document.getElementById('nftGrid');
    grid.innerHTML = ''; // 清空现有内容
    
    // 先获取汇率
    await fetchCryptoPrices();
    
    // 为每个集合创建加载中的卡片
    const loadingCards = nftCollections.map(collection => {
        const card = document.createElement('div');
        card.className = 'nft-card';
        const chainIcon = collection.type === 'evm' ? '💎' : '⚡️';
        const imagePath = collection.image || '';
        const loadingImageHtml = imagePath
            ? `<div class="nft-image-container">
                 <img src="${imagePath}" alt="${collection.name}" class="nft-image" style="opacity: 0.5;">
               </div>`
            : `<div class="nft-image-placeholder">${chainIcon}</div>`;
        
        card.innerHTML = `
            ${loadingImageHtml}
            <div class="nft-header">
                <div class="nft-name">${collection.name}</div>
                <div class="chain-icon">${chainIcon}</div>
            </div>
            <div class="nft-price-container">
                <div class="nft-price-usd">--</div>
                <div class="nft-price-original">--</div>
            </div>
            <div class="nft-status loading">
                <span class="loading-spinner"></span>加载中...
            </div>
        `;
        return card;
    });
    
    loadingCards.forEach(card => grid.appendChild(card));
    
    // 并行获取所有数据
    const pricePromises = nftCollections.map(collection => fetchFloorPrice(collection));
    const priceResults = await Promise.all(pricePromises);
    
    // 清空并重新渲染
    grid.innerHTML = '';
    
    nftCollections.forEach((collection, index) => {
        const priceData = priceResults[index];
        const card = renderNFTCard(collection, priceData);
        grid.appendChild(card);
    });
    
    // 更新最后更新时间
    const now = new Date();
    document.getElementById('lastUpdate').textContent = `最后更新: ${now.toLocaleTimeString('zh-CN')}`;
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 NFT 地板价监控看板已启动');
    console.log('📊 监控集合数量:', nftCollections.length);
    console.log('🔧 混合查询引擎: ETH (Moralis) + SOL (Magic Eden)');
    console.log('💰 价格统一: USD (CoinGecko)');
    console.log('🖼️ 图片源: 本地文件');
    
    // 加载数据
    loadAllNFTs();
    
    // 绑定刷新按钮
    document.getElementById('refreshBtn').addEventListener('click', () => {
        console.log('🔄 手动刷新数据...');
        loadAllNFTs();
    });
    
    // 每 60 秒自动刷新一次
    setInterval(() => {
        console.log('⏰ 自动刷新数据...');
        loadAllNFTs();
    }, 60000);
});
