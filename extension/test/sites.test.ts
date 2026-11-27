import { describe, expect, it } from "vitest";
import { siteFor } from "../src/sites";
import { carousell } from "../src/sites/carousell";
import { lazada } from "../src/sites/lazada";
import { shopee } from "../src/sites/shopee";
import { taobao } from "../src/sites/taobao";

// Use the live test document (not createHTMLDocument) so computed styles work.
function page(html: string, title = ""): Document {
  document.head.innerHTML = "";
  document.title = title;
  document.body.innerHTML = html;
  return document;
}

const ld = (obj: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;

describe("siteFor", () => {
  it.each([
    ["shopee.sg", "shopee"],
    ["www.lazada.sg", "lazada"],
    ["www.carousell.sg", "carousell"],
    ["item.taobao.com", "taobao"],
    ["detail.tmall.com", "taobao"],
    ["example.com", undefined],
    ["notshopee.sg", undefined],
  ])("%s → %s", (host, id) => {
    expect(siteFor(host)?.id).toBe(id);
  });
});

describe("product ids", () => {
  it.each([
    [shopee, "https://shopee.sg/Apple-AirPods-Pro-i.123456.987654321?sp_atk=x", "123456.987654321"],
    [shopee, "https://shopee.sg/product/123456/987654321", "123456.987654321"],
    [shopee, "https://shopee.sg/search?keyword=airpods", null],
    [lazada, "https://www.lazada.sg/products/apple-airpods-pro-i301234567-s5012345678.html", "301234567"],
    [lazada, "https://www.lazada.sg/shop/apple/", null],
    [carousell, "https://www.carousell.sg/p/iphone-15-pro-256gb-1312345678/", "1312345678"],
    [carousell, "https://www.carousell.sg/p/1312345678", "1312345678"],
    [carousell, "https://www.carousell.sg/categories/mobile-phones-215/", null],
    [taobao, "https://item.taobao.com/item.htm?id=712345678901&spm=a1z", "712345678901"],
    [taobao, "https://item.taobao.com/item.htm", null],
  ])("%#", (site, href, id) => {
    expect(site.productId(new URL(href))).toBe(id);
  });
});

describe("shopee", () => {
  const url = new URL("https://shopee.sg/AirPods-Pro-i.1.2");

  it("reads JSON-LD when it matches the page", () => {
    const doc = page(
      ld({
        "@context": "http://schema.org",
        "@type": "Product",
        name: "Apple AirPods Pro (2nd gen)",
        image: "https://down-sg.img.susercontent.com/file/abc",
        offers: { "@type": "Offer", price: "299.00", priceCurrency: "SGD", seller: { name: "Apple Flagship" } },
      }),
      "Apple AirPods Pro (2nd gen) | Shopee Singapore"
    );
    expect(shopee.extract(doc, url)).toMatchObject({
      title: "Apple AirPods Pro (2nd gen)",
      price: 299,
      currency: "SGD",
      seller: "Apple Flagship",
    });
  });

  it("ignores stale JSON-LD from a previous product and falls back to the page", () => {
    const doc = page(
      ld({ "@type": "Product", name: "Some Old Product", offers: { price: 5, priceCurrency: "SGD" } }) +
        `<p style="font-size:12px">$5.00 off</p><div><s style="font-size:30px">$399.00</s><span style="font-size:30px">$279.00</span></div>`,
      "Apple AirPods Pro (2nd gen) | Shopee Singapore"
    );
    expect(shopee.extract(doc, url)).toMatchObject({
      title: "Apple AirPods Pro (2nd gen)",
      price: 279,
      currency: "SGD",
      originalPrice: 399,
    });
  });

  it("reads the struck-through was-price next to JSON-LD data", () => {
    const doc = page(
      ld({ "@type": "Product", name: "Apple AirPods Pro 3", offers: { price: "315.00", priceCurrency: "SGD" } }) +
        `<div style="font-size:30px">$315.00</div><div style="font-size:16px;text-decoration-line:line-through">$349.00</div>`,
      "Apple AirPods Pro 3 | Shopee Singapore"
    );
    expect(shopee.extract(doc, url)).toMatchObject({ price: 315, originalPrice: 349 });
  });
});

describe("lazada", () => {
  it("prefers the on-page selected price and reads the was-price", () => {
    const doc = page(
      ld({
        "@type": "Product",
        name: "Dyson V12 Detect Slim",
        offers: { "@type": "AggregateOffer", lowPrice: 699, highPrice: 899, priceCurrency: "SGD" },
      }) +
        `<h1 class="pdp-mod-product-badge-title">Dyson V12 Detect Slim</h1>
         <span class="pdp-price pdp-price_type_normal">$749.00</span>
         <span class="pdp-price pdp-price_type_deleted">$1,049.00</span>`,
      "Dyson V12 Detect Slim | Lazada Singapore"
    );
    expect(lazada.extract(doc, new URL("https://www.lazada.sg/products/x-i1.html"))).toMatchObject({
      title: "Dyson V12 Detect Slim",
      price: 749,
      originalPrice: 1049,
      currency: "SGD",
    });
  });
});

describe("carousell", () => {
  it("reads JSON-LD price and the Condition field", () => {
    const doc = page(
      ld({
        "@type": "Product",
        name: "iPhone 15 Pro 256GB",
        image: ["https://media.karousell.com/media/photos/products/a.jpg"],
        offers: { price: "1100", priceCurrency: "SGD", itemCondition: "https://schema.org/UsedCondition" },
      }) + `<p>Condition</p><div><span>Lightly used</span></div>`,
      "iPhone 15 Pro 256GB | Mobile Phones | Carousell Singapore"
    );
    expect(carousell.extract(doc, new URL("https://www.carousell.sg/p/x-1/"))).toMatchObject({
      title: "iPhone 15 Pro 256GB",
      price: 1100,
      currency: "SGD",
      condition: "Lightly used",
      image: "https://media.karousell.com/media/photos/products/a.jpg",
    });
  });
});

describe("taobao", () => {
  it("reads hashed-class price, title and image in CNY", () => {
    const doc = page(
      `<div class="ItemHeader--mainTitle--3CIjqW5">夏季纯棉T恤男</div>
       <div class="Price--priceText--2nLbVda">68</div>
       <div class="ShopHeader--title--2qsBE_z">某某旗舰店</div>
       <img class="PicGallery--mainPic--34u4Jrw" src="//img.alicdn.com/imgextra/a.jpg">`,
      "夏季纯棉T恤男-淘宝网"
    );
    expect(taobao.extract(doc, new URL("https://item.taobao.com/item.htm?id=1"))).toEqual({
      title: "夏季纯棉T恤男",
      price: 68,
      currency: "CNY",
      originalPrice: undefined,
      image: "https://img.alicdn.com/imgextra/a.jpg",
      seller: "某某旗舰店",
    });
  });
});
