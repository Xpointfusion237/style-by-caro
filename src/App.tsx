import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties } from "react";
import {
  ArrowRight, CheckCircle2, ChevronDown, ChevronRight,
  Heart, MapPin, Menu, Search, ShieldCheck, ShoppingBag, ShoppingCart,
  Truck, UserRound, X,
} from "lucide-react";
import mockup from "../photo/Boutique mode élégante Style by Caro.png";
import Admin from "./Admin";
import { LiveModeratorPage, LivePage } from "./Live";

type CustomerReview = { id:string; display_name:string; rating:number; comment:string; sentiment:"positive"|"neutral"|"negative"; created_at:string; };

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  oldPrice?: number;
  discount?: string;
  spriteX: number;
  image_url?: string;
  stock?: number;
  real?: boolean;
  images?: string[];
  color?: string;
  size?: string;
  variants?: Product[];
};

const categories = [
  { name: "Robes", x: 64 },
  { name: "Vestes", x: 196 },
  { name: "Tops", x: 327 },
  { name: "Pantalons", x: 464 },
  { name: "Jupes", x: 595 },
  { name: "Ensembles", x: 725 },
  { name: "Accessoires", x: 855 },
  { name: "Chaussures", x: 983 },
  { name: "Promotions", x: 1112 },
];

const campaignImages = Object.entries(import.meta.glob<string>(
  "../photo/hero pour campgne/*.{webp,jpg,jpeg,png}",
  { eager: true, query: "?url", import: "default" }
)).sort(([a], [b]) => a.localeCompare(b, "fr", { numeric: true }))
 .map(([path, src]) => ({ src, name: path.split("/").pop() || "Campagne Style By Caro" }));

const money = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount) + " F";

function readStoredIds(key: string): string[] {
  try {
    if (typeof window === "undefined") return [];
    const value: unknown = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function Shop() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => readStoredIds("style-by-caro:favorites"));
  const [cart, setCart] = useState<string[]>(() => readStoredIds("style-by-caro:cart"));
  const [shopProducts, setShopProducts] = useState<Product[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [hoverVariantIndex, setHoverVariantIndex] = useState(0);
  const [hoverGalleryIndex, setHoverGalleryIndex] = useState(0);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [detailVariantIndex, setDetailVariantIndex] = useState(0);
  const [detailImageIndex, setDetailImageIndex] = useState(0);
  const [orderForm, setOrderForm] = useState({name:"",phone:"",email:"",zone:"",address:"",notes:""});
  const [orderSending,setOrderSending] = useState(false);
  const orderSubmitLock = useRef(false);
  const [lastPublicOrder,setLastPublicOrder] = useState<any>(null);
  const [trackingForm,setTrackingForm]=useState({order_number:"",phone:""});
  const [trackingBusy,setTrackingBusy]=useState(false);
  const [trackingResult,setTrackingResult]=useState<any>(null);
  const [trackingError,setTrackingError]=useState("");
  const [customerAccount,setCustomerAccount]=useState<any>(null);
  const [customerOrders,setCustomerOrders]=useState<any[]>([]);
  const [customerNotifications,setCustomerNotifications]=useState<any[]>([]);
  const [notificationBusy,setNotificationBusy]=useState(false);
  const [customerAuthMode,setCustomerAuthMode]=useState<"login"|"register">("login");
  const [customerAuthForm,setCustomerAuthForm]=useState({identifier:"",password:""});
  const [customerAuthBusy,setCustomerAuthBusy]=useState(false);
  const [customerAuthError,setCustomerAuthError]=useState("");
  const [customerAuthNotice,setCustomerAuthNotice]=useState("");
  const [customerProfileForm,setCustomerProfileForm]=useState({name:"",phone:"",email:""});
  const [customerProfileBusy,setCustomerProfileBusy]=useState(false);
  const [customerProfileError,setCustomerProfileError]=useState("");
  const [customerProfileNotice,setCustomerProfileNotice]=useState("");
  const [customerPasswordForm,setCustomerPasswordForm]=useState({current:"",next:""});
  const [customerPasswordBusy,setCustomerPasswordBusy]=useState(false);
  const [customerPasswordError,setCustomerPasswordError]=useState("");
  const [customerPasswordNotice,setCustomerPasswordNotice]=useState("");
  const [panel, setPanel] = useState<"cart" | "favorites" | "account" | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryCountry, setDeliveryCountry] = useState("Côte d’Ivoire");
  const [deliveryCity, setDeliveryCity] = useState("Bouaké");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewForm, setReviewForm] = useState({ display_name:"", rating:5, comment:"", website:"" });
  const [reviewSending, setReviewSending] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const adminSequence = useRef("");
  const adminSequenceTime = useRef(0);
  const [campaignIndex, setCampaignIndex] = useState(0);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoSlideIndex, setPromoSlideIndex] = useState(0);
  const [promoDay, setPromoDay] = useState(() => new Date().toLocaleDateString("fr-CA"));
  const [stylistOpen, setStylistOpen] = useState(false);
  const [stylistOccasion, setStylistOccasion] = useState("Quotidien");
  const [stylistStyle, setStylistStyle] = useState("Élégant");
  const [stylistBudget, setStylistBudget] = useState("50000");
  const [outfitOpen, setOutfitOpen] = useState(false);
  const [outfitSelection, setOutfitSelection] = useState<Record<string,string>>({});
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [restockOpen, setRestockOpen] = useState(false);
  const [restockProductId, setRestockProductId] = useState("");
  const [restockForm, setRestockForm] = useState({name:"",email:"",phone:""});
  const [restockBusy, setRestockBusy] = useState(false);
  const [restockFeedback, setRestockFeedback] = useState("");
  const toastTimer = useRef<number | null>(null);

  useEffect(()=>{let active=true;fetch("/api/customer",{cache:"no-store"}).then(async response=>{if(!response.ok)throw new Error("Compte client indisponible");return response.json();}).then(data=>{if(active&&data.authenticated){setCustomerAccount(data.customer);setCustomerOrders(data.orders||[]);setCustomerNotifications(data.notifications||[]);}}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{if(customerAccount){setOrderForm(current=>({...current,name:customerAccount.name||current.name,phone:customerAccount.phone||current.phone,email:customerAccount.email||current.email}));setCustomerProfileForm({name:customerAccount.name||"",phone:customerAccount.phone||"",email:customerAccount.email||""});}},[customerAccount]);
  useEffect(()=>{if(!customerAccount)return;let active=true;(async()=>{try{const response=await fetch("/api/favorites",{cache:"no-store"});if(!response.ok)return;const result=await response.json();if(!active||!Array.isArray(result.favorites))return;const merged=[...new Set([...favorites,...result.favorites])];setFavorites(merged);for(const productId of favorites){if(!result.favorites.includes(productId))void fetch("/api/favorites",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({product_id:productId,favorite:true})}).catch(()=>{});}}catch{}})();return()=>{active=false}},[customerAccount?.id]);

  useEffect(()=>{if(!customerAccount)return;let active=true;const refresh=()=>fetch("/api/customer",{cache:"no-store"}).then(response=>response.json()).then(data=>{if(active&&data.authenticated)setCustomerNotifications(data.notifications||[]);}).catch(()=>{});const timer=window.setInterval(refresh,30000);return()=>{active=false;window.clearInterval(timer);};},[customerAccount?.id]);

  useEffect(() => {
    let active = true;
    fetch("/api/reviews", { cache:"no-store" }).then(async response => {
      if (!response.ok) throw new Error("Chargement indisponible");
      return response.json();
    }).then(result => { if (active && Array.isArray(result.reviews)) setReviews(result.reviews); }).catch(() => {});
    return () => { active = false; };
  }, []);

  // Fermer les fenêtres ouvertes avec Échap et empêcher le défilement derrière une fenêtre.
  useEffect(() => {
    const hasDialog = Boolean(lastPublicOrder || detailProductId || selectedCollection || promoModalOpen || aboutOpen || panel || sizeGuideOpen || restockOpen || stylistOpen || outfitOpen);
    const previousOverflow = document.body.style.overflow;
    if (hasDialog) document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (lastPublicOrder) setLastPublicOrder(null);
      else if (restockOpen) setRestockOpen(false);
      else if (sizeGuideOpen) setSizeGuideOpen(false);
      else if (stylistOpen) setStylistOpen(false);
      else if (outfitOpen) setOutfitOpen(false);
      else if (detailProductId) setDetailProductId(null);
      else if (selectedCollection) setSelectedCollection(null);
      else if (promoModalOpen) setPromoModalOpen(false);
      else if (aboutOpen) setAboutOpen(false);
      else if (panel) setPanel(null);
      else if (deliveryOpen) setDeliveryOpen(false);
      else if (collectionsOpen) setCollectionsOpen(false);
      else if (mobileMenu) setMobileMenu(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [lastPublicOrder, detailProductId, selectedCollection, promoModalOpen, aboutOpen, panel, deliveryOpen, collectionsOpen, mobileMenu, sizeGuideOpen, restockOpen, stylistOpen, outfitOpen]);

  // Fermer les menus lorsqu'un clic est effectué hors de leur zone.
  useEffect(() => {
    const closeMenusOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".collections-dropdown, .delivery-dropdown, .mobile-menu, .desktop-nav button, .mobile-actions button")) return;
      setCollectionsOpen(false);
      setDeliveryOpen(false);
      setMobileMenu(false);
    };
    document.addEventListener("pointerdown", closeMenusOutside);
    return () => document.removeEventListener("pointerdown", closeMenusOutside);
  }, []);

  const spriteStyle = { "--mockup": `url("${mockup}")` } as CSSProperties;

  const availableCategories = useMemo(() => {
    const known = new Set(categories.map((item) => item.name.toLocaleLowerCase("fr")));
    const extra = [...new Set(shopProducts.map((product) => product.category.trim()).filter(Boolean))]
      .filter((name) => !known.has(name.toLocaleLowerCase("fr")))
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((name) => ({ name, x: null as number | null }));
    return [...categories, ...extra];
  }, [shopProducts]);

  const visibleProducts = useMemo(() => shopProducts.filter((product) => {
    const searchableText = [product.name, product.category, product.color, product.size].filter(Boolean).join(" ").toLocaleLowerCase("fr");
    const matchesQuery = searchableText.includes(query.toLocaleLowerCase("fr"));
    const matchesCategory = !category ||
      (category === "Promotions" ? Boolean(product.discount) : product.category === category);
    return matchesQuery && matchesCategory;
  }), [shopProducts, query, category]);

  const displayProducts = useMemo(() => {
    const groups = new Map<string, Product[]>();
    visibleProducts.forEach((product) => {
      const key = [product.name.trim().toLocaleLowerCase("fr"), product.category.trim().toLocaleLowerCase("fr"), (product.size || "").trim().toLocaleLowerCase("fr")].join("::");
      groups.set(key, [...(groups.get(key) || []), product]);
    });
    const result: Product[] = [];
    groups.forEach((items) => {
      const available = items.filter((item) => Number(item.stock) > 0 && Boolean(item.color?.trim()));
      const colors = [...new Set(available.map((item) => item.color!.trim().toLocaleLowerCase("fr")))];
      if (colors.length > 1) {
        const variants = colors.map((color) => available.find((item) => item.color!.trim().toLocaleLowerCase("fr") === color)!).filter(Boolean);
        result.push({ ...variants[0], variants });
      } else result.push(...items);
    });
    return result;
  }, [visibleProducts]);

  useEffect(() => {
    const product = displayProducts.find((item) => item.id === hoveredProductId);
    if (!product?.variants || product.variants.length < 2) return;
    const timer = window.setInterval(() => setHoverVariantIndex((index) => (index + 1) % product.variants!.length), 1100);
    return () => window.clearInterval(timer);
  }, [hoveredProductId, displayProducts]);

  useEffect(() => {
    try { window.localStorage.setItem("style-by-caro:cart", JSON.stringify(cart)); } catch { /* Stockage local indisponible : le panier reste utilisable en mémoire. */ }
  }, [cart]);

  useEffect(() => {
    try { window.localStorage.setItem("style-by-caro:favorites", JSON.stringify(favorites)); } catch { /* Stockage local indisponible : les favoris restent utilisables en mémoire. */ }
  }, [favorites]);

  useEffect(() => {
    if (!catalogLoaded) return;
    const validIds = new Set(shopProducts.map((product) => product.id));
    setCart((current) => current.filter((id) => validIds.has(id)));
    setFavorites((current) => current.filter((id) => validIds.has(id)));
  }, [catalogLoaded, shopProducts]);

  const cartProducts = cart.map((id) => shopProducts.find((product) => product.id === id)!).filter(Boolean);
  const favoriteProducts = favorites.map((id) => shopProducts.find((product) => product.id === id)!).filter(Boolean);
  const cartTotal = cartProducts.reduce((total, product) => total + product.price, 0);
  const stylistRecommendations = useMemo(() => {
    const occasionTerms: Record<string,string[]> = {
      "Quotidien":["top","pantalon","jupe"], "Travail":["veste","pantalon","top"],
      "Cérémonie":["robe","ensemble"], "Sortie":["robe","jupe","top"], "Soirée":["robe","ensemble"]
    };
    const styleTerms: Record<string,string[]> = {
      "Élégant":["robe","ensemble","veste"], "Décontracté":["top","pantalon","jupe"],
      "Chic":["robe","ensemble","accessoire"], "Moderne":["top","pantalon","veste"], "Classique":["robe","veste","jupe"]
    };
    const terms=[...(occasionTerms[stylistOccasion]||[]),...(styleTerms[stylistStyle]||[])];
    return displayProducts.filter(p=>Number(p.stock)>0&&p.real&&p.price<=Math.max(0,Number(stylistBudget)||0))
      .sort((a,b)=>{
        const score=(p:Product)=>terms.reduce((total,term)=>total+((p.category+" "+p.name).toLocaleLowerCase("fr").includes(term)?1:0),0);
        return score(b)-score(a);
      }).slice(0,8);
  },[displayProducts,stylistOccasion,stylistStyle,stylistBudget]);
  const cartComplementaryProducts = useMemo(() => {
    if (!cartProducts.length) return [];
    const classify = (product: Product) => {
      const value=(product.category+" "+product.name).toLocaleLowerCase("fr");
      if (["robe","ensemble"].some(term=>value.includes(term))) return "dress";
      if (["haut","top","chemise","blouse","t-shirt","polo"].some(term=>value.includes(term))) return "top";
      if (["bas","pantalon","jupe","short"].some(term=>value.includes(term))) return "bottom";
      if (["chaussure","sandale","talon","basket","escarpin"].some(term=>value.includes(term))) return "shoes";
      if (["accessoire","sac","bijou","ceinture","foulard"].some(term=>value.includes(term))) return "accessory";
      if (["veste","blazer","manteau"].some(term=>value.includes(term))) return "jacket";
      return "other";
    };
    const present=new Set(cartProducts.map(classify));
    const score=(kind:string) => {
      if (present.has("dress")) return ({shoes:5,accessory:4,jacket:2,top:0,bottom:0} as Record<string,number>)[kind]||0;
      if (present.has("top") && !present.has("bottom")) return ({bottom:5,shoes:3,accessory:2,jacket:1} as Record<string,number>)[kind]||0;
      if (present.has("bottom") && !present.has("top")) return ({top:5,shoes:3,accessory:2,jacket:1} as Record<string,number>)[kind]||0;
      if (present.has("shoes")) return ({dress:3,top:2,bottom:2,accessory:3,jacket:1} as Record<string,number>)[kind]||0;
      if (present.has("accessory")) return ({dress:3,top:2,bottom:2,shoes:3,jacket:1} as Record<string,number>)[kind]||0;
      return ({shoes:2,accessory:2,top:1,bottom:1,dress:1} as Record<string,number>)[kind]||0;
    };
    const inCart=new Set(cart.map(id=>id));
    return displayProducts
      .filter(product=>product.real&&Number(product.stock)>cart.filter(id=>id===product.id).length&&!inCart.has(product.id))
      .map(product=>({product,rank:score(classify(product))}))
      .filter(item=>item.rank>0)
      .sort((a,b)=>b.rank-a.rank||a.product.price-b.product.price)
      .slice(0,4)
      .map(item=>item.product);
  },[cartProducts,cart,displayProducts]);
  const dailyCampaignImages = useMemo(() => {
    if (campaignImages.length <= 2) return campaignImages;
    const fixedFirst = campaignImages.slice(0, 1);
    const rotating = campaignImages.slice(1).map((item) => {
      const key = item.name + promoDay;
      const rank = [...key].reduce((sum, char, index) => (sum + char.charCodeAt(0) * (index + 17)) % 2147483647, 0);
      return { item, rank };
    }).sort((a, b) => a.rank - b.rank).map(({ item }) => item);
    return [...fixedFirst, ...rotating];
  }, [promoDay]);
  const campaign = dailyCampaignImages[campaignIndex];

  const promoProducts = useMemo(() => {
    const candidates = displayProducts.flatMap((product) => {
      const variants = product.variants?.length ? product.variants : [product];
      return variants.flatMap((variant) => {
        const photos = [...new Set([...(variant.images || []), variant.image_url, ...(product.images || []), product.image_url].filter((url): url is string => Boolean(url)))];
        return photos.map((promoImage, index) => ({ ...variant, promoKey: variant.id + "-photo-" + index, promoImage }));
      });
    });
    const ordered = [...candidates].sort((a, b) => {
      const rank = (value: string) => [...(value + promoDay)].reduce(
        (sum, char, index) => (sum + char.charCodeAt(0) * (index + 29)) % 2147483647, 0
      );
      return rank(a.promoKey + a.promoImage) - rank(b.promoKey + b.promoImage);
    });
    return ordered.slice(0, 2);
  }, [displayProducts, promoDay]);

  const promoSlides = useMemo(() => {
    const slides: Array<{ id: string; title: string; subtitle: string; image?: string; product?: Product; original?: boolean }> = [
      { id: "signature", title: "Nouvelle collection", subtitle: "L’élégance au quotidien" }
    ];
    promoProducts.forEach((product) => slides.push({ id: product.promoKey, title: product.name, subtitle: product.category || "Sélection Style By Caro", image: product.promoImage, product }));
    if (slides.length < 3) campaignImages.forEach((item, index) => {
      if (slides.length < 3 && !slides.some((slide) => slide.image === item.src)) slides.push({ id: "campaign-" + index, title: "La sélection Style By Caro", subtitle: "Découvrez nos nouveautés", image: item.src });
    });
    return slides;
  }, [promoProducts]);

  useEffect(() => {
    const timer = window.setInterval(() => setPromoDay(new Date().toLocaleDateString("fr-CA")), 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (promoSlides.length < 2) return;
    const timer = window.setInterval(() => setPromoSlideIndex((current) => (current + 1) % promoSlides.length), 5000);
    return () => window.clearInterval(timer);
  }, [promoSlides.length]);


  useEffect(() => {
    let active = true;
    const refreshCatalog = () => {
      fetch("/api/commerce", { cache: "no-store" })
        .then((response) => response.ok ? response.json() : Promise.reject())
        .then((data) => {
          if (!active || !Array.isArray(data.products)) return;
          setShopProducts(data.products.map((p: any) => ({
            id: String(p.id), name: p.name, category: p.category || "Autres",
            price: Number(p.promo_price ?? p.sale_price) || 0,
            oldPrice: Number(p.promo_price && p.sale_price > p.promo_price ? p.sale_price : 0) || undefined,
            discount: p.promo_price && p.sale_price > p.promo_price ? `-${Math.round((1 - p.promo_price / p.sale_price) * 100)}%` : undefined,
            spriteX: 0, image_url: p.image_url || undefined, images: Array.isArray(p.images) ? p.images : [],
            stock: Number(p.stock) || 0, color: p.color || "", size: p.size || "", real: true
          })));
          setCatalogError("");
          setCatalogLoaded(true);
        }).catch(() => {
          if (active) setCatalogError("Le catalogue ne peut pas être chargé pour le moment. Vérifiez votre connexion puis réessayez.");
        });
    };
    refreshCatalog();
    const timer = window.setInterval(refreshCatalog, 10 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [catalogRetry]);

  useEffect(() => {
    const previewMode = new URLSearchParams(window.location.search).has("phonePreview");
    document.body.classList.toggle("phone-preview-mode", previewMode);
    return () => document.body.classList.remove("phone-preview-mode");
  }, []);

  useEffect(() => {
    const handleAdminShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || !/[a-z]/i.test(event.key)) return;
      if ((event.target as HTMLElement | null)?.getAttribute("type") === "password") return;
      const now = Date.now();
      if (now - adminSequenceTime.current > 1800) adminSequence.current = "";
      adminSequenceTime.current = now;
      adminSequence.current = (adminSequence.current + event.key.toLocaleLowerCase()).slice(-4);
      if (adminSequence.current === "caro") {
        adminSequence.current = "";
        setPanel(null);
        setMobileMenu(false);
        window.location.assign("/admin");
      }
    };
    window.addEventListener("keydown", handleAdminShortcut);
    return () => {
      window.removeEventListener("keydown", handleAdminShortcut);
    };
  }, []);

  useEffect(() => {
    if (campaignImages.length < 2) return;
    const timer = window.setInterval(() => setCampaignIndex((current) => (current + 1) % campaignImages.length), 5500);
    return () => window.clearInterval(timer);
  }, []);

  const notify = (message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, 2600);
  };

  const toggleFavorite = (id: string) => {
    const exists = favorites.includes(id);
    setFavorites((current) => exists ? current.filter((item) => item !== id) : [...current, id]);
    if(customerAccount)void fetch("/api/favorites",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({product_id:id,favorite:!exists})}).then(async response=>{if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.error||"Synchronisation indisponible");}}).catch(()=>notify("Favori enregistré sur cet appareil, synchronisation à réessayer."));
    notify(exists ? "Article retiré des favoris" : "Article ajouté aux favoris");
  };

  const openProductDetails = (product: Product, variantIndex = 0) => { setDetailProductId(product.id); setDetailVariantIndex(variantIndex); setDetailImageIndex(0); };
  const submitRestockRequest = async (event:React.FormEvent) => {
    event.preventDefault();
    if(!restockProductId||restockBusy)return;
    setRestockBusy(true);setRestockFeedback("");
    try{
      const response=await fetch("/api/restock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({product_id:restockProductId,...restockForm})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Demande impossible");
      setRestockFeedback(result.message||"Votre demande est enregistrée.");
      notify(result.already_registered?"Vous êtes déjà inscrit à cette alerte.":"Alerte de disponibilité enregistrée.");
    }catch(error){setRestockFeedback(error instanceof Error?error.message:"Impossible d'enregistrer la demande.");}
    finally{setRestockBusy(false);}
  };


  const addToCart = (id: string): boolean => {
    const product=shopProducts.find(p=>p.id===id);
    if(!product){notify("Cet article n’est plus disponible dans le catalogue.");return false;}
    const currentQuantity=cart.filter(x=>x===id).length;
    if(currentQuantity>=20){notify("La quantité maximale est de 20 exemplaires par article.");return false;}
    if(product.real&&Number(product.stock)<=currentQuantity){notify("Stock disponible insuffisant.");return false;}
    if(!product.real){notify("Catalogue de présentation : article non commandable en ligne.");return false;}
    setCart((current) => [...current, id]);
    notify("Article ajouté au panier");
    return true;
  };

  const submitPublicOrder=async(event:React.FormEvent)=>{event.preventDefault();if(orderSubmitLock.current||!cartProducts.length)return;orderSubmitLock.current=true;setOrderSending(true);try{const liveOffers=(()=>{try{return JSON.parse(window.localStorage.getItem("style-by-caro:live-offers")||"{}");}catch{return {};}})();const items=Array.from(new Set(cart)).map(productId=>({product_id:productId,quantity:cart.filter(id=>id===productId).length,...(liveOffers[productId]?.offer_id?{live_offer_id:liveOffers[productId].offer_id,live_offer_quantity:Math.min(1,Number(liveOffers[productId].quantity)||1)}:{})}));const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"create_order",customer_name:orderForm.name,customer_phone:orderForm.phone,customer_email:orderForm.email,delivery_zone:orderForm.zone,delivery_address:orderForm.address,notes:orderForm.notes,delivery_fee:0,source_live_session_id:window.localStorage.getItem("style-by-caro:live-source")||"",items})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Commande impossible");setLastPublicOrder(result.order);setCart([]);window.localStorage.removeItem("style-by-caro:live-offers");window.localStorage.removeItem("style-by-caro:live-source");setOrderForm(customerAccount?{name:customerAccount.name||"",phone:customerAccount.phone||"",email:customerAccount.email||"",zone:"",address:"",notes:""}:{name:"",phone:"",email:"",zone:"",address:"",notes:""});if(customerAccount){try{const accountResponse=await fetch("/api/customer",{cache:"no-store"});const accountData=await accountResponse.json();if(accountResponse.ok&&accountData.authenticated){setCustomerAccount(accountData.customer);setCustomerOrders(accountData.orders||[]);}}catch{ /* La commande reste confirmée même si l'historique ne se recharge pas. */ }}notify("Commande "+result.order.order_number+" enregistrée.");}catch(error){notify(error instanceof Error?error.message:"Erreur lors de la commande");}finally{orderSubmitLock.current=false;setOrderSending(false);}};

  const submitCustomerAuth=async(event:React.FormEvent)=>{
    event.preventDefault();setCustomerAuthBusy(true);setCustomerAuthError("");setCustomerAuthNotice("");
    try{
      const response=await fetch("/api/customer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:customerAuthMode,...customerAuthForm})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Connexion impossible");
      const accountResponse=await fetch("/api/customer",{cache:"no-store"});const accountData=await accountResponse.json();
      if(!accountResponse.ok||!accountData.authenticated)throw new Error("Session client non confirmée.");
      setCustomerAccount(accountData.customer);setCustomerOrders(accountData.orders||[]);setCustomerNotifications(accountData.notifications||[]);setCustomerAuthForm(current=>({...current,password:""}));
      setCustomerAuthNotice(customerAuthMode==="register"?"Compte client créé.":"Connexion réussie.");
    }catch(error){setCustomerAuthError(error instanceof Error?error.message:"Opération impossible");}
    finally{setCustomerAuthBusy(false);}
  };
  const markCustomerNotification=async(notificationId?:string)=>{if(!customerAccount)return;setNotificationBusy(true);try{const response=await fetch("/api/customer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(notificationId?{action:"notification_read",notification_id:notificationId}:{action:"notifications_read_all"})});if(!response.ok)throw new Error("Mise à jour des notifications impossible.");const now=new Date().toISOString();setCustomerNotifications(current=>current.map(item=>!notificationId||item.id===notificationId?{...item,read_at:item.read_at||now}:item));}catch(error){setCustomerAuthError(error instanceof Error?error.message:"Notification indisponible.");}finally{setNotificationBusy(false);}};
  const logoutCustomer=async()=>{
    setCustomerAuthBusy(true);setCustomerAuthError("");setCustomerAuthNotice("");
    try{const response=await fetch("/api/customer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(!response.ok)throw new Error("Déconnexion impossible");setCustomerAccount(null);setCustomerOrders([]);setCustomerNotifications([]);setCustomerAuthNotice("Vous êtes déconnecté.");}
    catch(error){setCustomerAuthError(error instanceof Error?error.message:"Déconnexion impossible");}
    finally{setCustomerAuthBusy(false);}
  };
  const updateCustomerProfile=async(event:React.FormEvent)=>{
    event.preventDefault();setCustomerProfileBusy(true);setCustomerProfileError("");setCustomerProfileNotice("");
    try{const response=await fetch("/api/customer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"profile_update",...customerProfileForm})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Mise à jour impossible");setCustomerAccount(result.customer);setCustomerProfileNotice("Coordonnées mises à jour.");}
    catch(error){setCustomerProfileError(error instanceof Error?error.message:"Mise à jour impossible");}
    finally{setCustomerProfileBusy(false);}
  };
  const changeCustomerPassword=async(event:React.FormEvent)=>{
    event.preventDefault();setCustomerPasswordBusy(true);setCustomerPasswordError("");setCustomerPasswordNotice("");
    try{const response=await fetch("/api/customer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"password_update",current_password:customerPasswordForm.current,new_password:customerPasswordForm.next})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Changement impossible");setCustomerPasswordForm({current:"",next:""});setCustomerPasswordNotice("Mot de passe modifié. Les autres sessions ont été fermées.");}
    catch(error){setCustomerPasswordError(error instanceof Error?error.message:"Changement impossible");}
    finally{setCustomerPasswordBusy(false);}
  };
  const trackOrder=async(event:React.FormEvent)=>{event.preventDefault();if(trackingBusy)return;const orderNumber=trackingForm.order_number.trim().toUpperCase(),phone=trackingForm.phone.trim();if(!orderNumber||phone.replace(/\D/g,"").length<8){setTrackingResult(null);setTrackingError("Saisissez un numéro de commande et le téléphone utilisé lors de l’achat.");return;}setTrackingBusy(true);setTrackingError("");setTrackingResult(null);try{const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"track_order",order_number:orderNumber,customer_phone:phone})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Vérification impossible");if(!result.order||!Array.isArray(result.order.items)||!Array.isArray(result.order.timeline))throw new Error("Les informations de suivi reçues sont incomplètes. Réessayez.");setTrackingResult(result.order);}catch(error){setTrackingError(error instanceof Error?error.message:"Erreur de vérification");}finally{setTrackingBusy(false);}};
  const submitReview=async(event:React.FormEvent)=>{event.preventDefault();setReviewSending(true);setReviewFeedback("");try{const response=await fetch("/api/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(reviewForm)});const result=await response.json();if(!response.ok)throw new Error(result.error||"Envoi impossible");setReviewFeedback(result.message||"Avis envoyé pour vérification.");setReviewForm({display_name:"",rating:5,comment:"",website:""});}catch(error){setReviewFeedback(error instanceof Error?error.message:"Impossible d'envoyer votre avis.");}finally{setReviewSending(false);}};
  const orderStatusLabel=(status:string)=>({pending:"En attente de confirmation",confirmed:"Commande confirmée",preparing:"En préparation",ready:"Prête à être remise",delivered:"Livrée",cancelled:"Annulée"} as Record<string,string>)[status]||status;
  const orderTimelineLabel=(entry:any)=>entry.event_type==="created"?"Commande enregistrée":entry.event_type==="payment"?(entry.payment_status==="paid"?"Paiement confirmé":"Paiement mis à jour"):orderStatusLabel(entry.status);
  const openPanel = (name: "cart" | "favorites" | "account") => {
    setPanel(name);
    setMobileMenu(false);
    setCollectionsOpen(false);
    setDeliveryOpen(false);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileMenu(false);
  };

  return (
    <div className="site" style={spriteStyle}>
      <header className="main-header">
        <a className="brand-lockup" href="#accueil" aria-label="Style By Caro, accueil"><span className="brand-monogram">SC</span><span className="brand-script">Style By Caro</span></a>
        <a className="mobile-brand" href="#accueil">STYLE BY <b>CARO</b><small>Mode au féminin, style à volonté !</small></a>
        <form className="search-box" onSubmit={(event) => { event.preventDefault(); scrollTo("produits"); }}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un article..." aria-label="Rechercher un article" />
          <button type="submit" aria-label="Rechercher"><Search size={23} /></button>
        </form>
        <div className="header-actions">
          <button type="button" onClick={() => openPanel("account")}><UserRound /><span>Suivi commande <ChevronDown size={12} /></span></button>
          <button type="button" onClick={() => openPanel("favorites")}><Heart /><span>Mes favoris</span></button>
          <button type="button" onClick={() => openPanel("cart")} className="cart-action"><ShoppingCart /><span>Mon panier <ChevronDown size={12} /></span><i>{cart.length}</i></button>
        </div>
        <div className="mobile-actions">
          <button type="button" aria-label="Favoris" onClick={() => openPanel("favorites")}><Heart /></button>
          <button type="button" aria-label="Panier" onClick={() => openPanel("cart")}><ShoppingCart /><i>{cart.length}</i></button>
          <button type="button" aria-label="Menu" onClick={() => { setMobileMenu((open) => !open); setCollectionsOpen(false); setDeliveryOpen(false); }}><Menu /></button>
        </div>
      </header>

      <nav className="desktop-nav">
        <a className="active" href="#accueil">⌂ <span>Accueil</span></a>
        <button type="button" onClick={() => { setCollectionsOpen((open) => !open); setDeliveryOpen(false); setMobileMenu(false); }}>♟ <span>Nos Collections</span><ChevronDown size={14} /></button>
        <button type="button" onClick={() => { setQuery(""); setCategory("Promotions"); setSelectedCollection("Promotions"); setMobileMenu(false); setCollectionsOpen(false); setDeliveryOpen(false); }}>✦ <span>Promotions</span><b className="percent">％</b></button>
        <button type="button" onClick={() => { setAboutOpen(true); setMobileMenu(false); setCollectionsOpen(false); setDeliveryOpen(false); }}>▦ <span>À propos</span></button>
        <div className="delivery-nav-wrap">
          <button type="button" aria-expanded={deliveryOpen} onClick={() => { setDeliveryOpen((open) => !open); setCollectionsOpen(false); setMobileMenu(false); }}><Truck size={21} /><span>Livraison</span><ChevronDown size={14} /></button>

        </div>
        <a href="/live" className="live-nav">● <span>LIVE</span></a>
        <a className="whatsapp" href="https://wa.me/2250789469620?text=Bonjour%20Style%20By%20Caro%2C%20je%20souhaite%20des%20informations." target="_blank" rel="noreferrer">◉ <span>Commander sur WhatsApp</span></a>
      </nav>

      {mobileMenu && <nav className="mobile-menu">
        <button type="button" onClick={() => scrollTo("accueil")}>Accueil</button>
        <button type="button" onClick={() => { setCollectionsOpen((open) => !open); setDeliveryOpen(false); setMobileMenu(false); }}>Nos collections</button>
        <button type="button" onClick={() => { setQuery(""); setCategory("Promotions"); setSelectedCollection("Promotions"); setMobileMenu(false); }}>Promotions</button>
        <button type="button" onClick={() => { setAboutOpen(true); setMobileMenu(false); }}>À propos</button>
        <button type="button" onClick={() => { setDeliveryOpen((open) => !open); setCollectionsOpen(false); setMobileMenu(false); }}>Livraison · {deliveryCountry}{deliveryCity ? `, ${deliveryCity}` : ""}</button>
        {deliveryOpen && <div className="mobile-delivery-selectors">
          <label>Pays<select value={deliveryCountry} onChange={(event) => { setDeliveryCountry(event.target.value); setDeliveryCity(""); }}><option>Côte d’Ivoire</option><option>Burkina Faso</option><option>Mali</option><option>Ghana</option><option>Sénégal</option><option>Togo</option><option>Bénin</option><option>Guinée</option><option>Niger</option></select></label>
          <label>Ville<select value={deliveryCity} onChange={(event) => setDeliveryCity(event.target.value)}><option value="">Choisir une ville</option>{(deliveryCountry === "Côte d’Ivoire" ? ["Abidjan","Bouaké","Yamoussoukro","Daloa","Korhogo","San-Pédro","Man","Gagnoa","Abengourou","Bondoukou","Odienné","Ferkessédougou"] : deliveryCountry === "Burkina Faso" ? ["Ouagadougou","Bobo-Dioulasso","Koudougou","Banfora"] : deliveryCountry === "Mali" ? ["Bamako","Sikasso","Ségou","Mopti"] : deliveryCountry === "Ghana" ? ["Accra","Kumasi","Tamale","Takoradi"] : deliveryCountry === "Sénégal" ? ["Dakar","Thiès","Saint-Louis","Kaolack"] : deliveryCountry === "Togo" ? ["Lomé","Sokodé","Kara"] : deliveryCountry === "Bénin" ? ["Cotonou","Porto-Novo","Parakou"] : deliveryCountry === "Guinée" ? ["Conakry","Kindia","Labé"] : ["Niamey","Maradi","Zinder"]).map((city) => <option key={city}>{city}</option>)}</select></label>
          <small>La disponibilité et les frais sont confirmés par la boutique.</small>
        </div>}
        <button type="button" onClick={() => openPanel("account")}>Suivre ma commande</button>
        <a href="/live">Style By Caro LIVE</a>
        <a href="https://wa.me/2250789469620?text=Bonjour%20Style%20By%20Caro%2C%20je%20souhaite%20des%20informations." target="_blank" rel="noreferrer">Contacter sur WhatsApp</a>
      </nav>}

      {collectionsOpen && createPortal(<div className="collections-dropdown" role="menu" aria-label="Choisir une collection">
        <div className="collections-dropdown-title">NOS COLLECTIONS</div>
        {availableCategories.map((item) => <button type="button" role="menuitem" key={item.name} onClick={() => { setCategory(item.name); setQuery(""); setSelectedCollection(item.name); setCollectionsOpen(false); }}><span>{item.name}</span><ChevronRight size={15} /></button>)}
      </div>, document.body)}
      {deliveryOpen && createPortal(<div className="delivery-dropdown">
        <strong>Zone de livraison</strong>
        <label>Pays<select value={deliveryCountry} onChange={(event) => { setDeliveryCountry(event.target.value); setDeliveryCity(""); setOrderForm((current) => ({ ...current, zone: "" })); }}><option>Côte d’Ivoire</option><option>Burkina Faso</option><option>Mali</option><option>Ghana</option><option>Sénégal</option><option>Togo</option><option>Bénin</option><option>Guinée</option><option>Niger</option></select></label>
        <label>Ville<select value={deliveryCity} onChange={(event) => { setDeliveryCity(event.target.value); setOrderForm((current) => ({ ...current, zone: event.target.value ? `${event.target.value}, ${deliveryCountry}` : "" })); }}><option value="">Choisir une ville</option>{(deliveryCountry === "Côte d’Ivoire" ? ["Abidjan","Bouaké","Yamoussoukro","Daloa","Korhogo","San-Pédro","Man","Gagnoa","Abengourou","Bondoukou","Odienné","Ferkessédougou"] : deliveryCountry === "Burkina Faso" ? ["Ouagadougou","Bobo-Dioulasso","Koudougou","Banfora"] : deliveryCountry === "Mali" ? ["Bamako","Sikasso","Ségou","Mopti"] : deliveryCountry === "Ghana" ? ["Accra","Kumasi","Tamale","Takoradi"] : deliveryCountry === "Sénégal" ? ["Dakar","Thiès","Saint-Louis","Kaolack"] : deliveryCountry === "Togo" ? ["Lomé","Sokodé","Kara"] : deliveryCountry === "Bénin" ? ["Cotonou","Porto-Novo","Parakou"] : deliveryCountry === "Guinée" ? ["Conakry","Kindia","Labé"] : ["Niamey","Maradi","Zinder"]).map((city) => <option key={city}>{city}</option>)}</select></label>
        <small>La disponibilité et les frais sont confirmés par la boutique avant validation.</small>
      </div>, document.body)}
      {selectedCollection && <div className="collections-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCollection(null); }}>
        <section className="collections-dialog" role="dialog" aria-modal="true" aria-labelledby="collections-title">
          <div className="collections-head"><div><small>STYLE BY CARO · SÉLECTION</small><h2 id="collections-title">{selectedCollection}</h2><p>{selectedCollection === "Promotions" ? "Les articles actuellement en promotion." : "Découvrez les articles de cette collection."}</p></div><button type="button" onClick={() => setSelectedCollection(null)} aria-label="Fermer la collection"><X /></button></div>
          <div className="collection-products">
            {displayProducts.filter((product) => selectedCollection === "Promotions" ? Boolean(product.discount || product.variants?.some((variant) => variant.discount)) : product.category === selectedCollection).map((product) => <button type="button" className="collection-product" key={product.id} onClick={() => { setSelectedCollection(null); openProductDetails(product); }}>
              {(product.images?.[0] || product.image_url) ? <img src={product.images?.[0] || product.image_url} alt={product.name} /> : <span className="collection-product-placeholder"><ShoppingBag /></span>}
              <span className="collection-product-info"><b>{product.name}</b><strong>{money(product.price)}</strong>{Number(product.stock) > 0 ? <small>Disponible</small> : <small>Indisponible</small>}</span>
            </button>)}
            {displayProducts.filter((product) => selectedCollection === "Promotions" ? Boolean(product.discount || product.variants?.some((variant) => variant.discount)) : product.category === selectedCollection).length === 0 && <p className="collection-no-products">Aucun article disponible dans cette collection pour le moment.</p>}
          </div>
        </section>
      </div>}

      <main id="accueil">
        <section className="hero campaign-hero" aria-label="Campagne Style By Caro">
          {campaign && <img key={campaign.src} className="campaign-image" src={campaign.src} alt="Campagne Style By Caro" fetchPriority="high" />}
          <div className="campaign-overlay"><span>STYLE BY CARO</span><h1>Mode au féminin,<br /><em>style à volonté !</em></h1><button type="button" onClick={() => scrollTo("produits")}>Acheter maintenant <ArrowRight size={18} /></button></div>
          {campaignImages.length > 1 && <div className="campaign-dots" aria-label="Défilement automatique des campagnes">{campaignImages.map((item, index) => <span key={item.src} className={index === campaignIndex ? "active" : ""} aria-hidden="true" />)}</div>}
          <aside className="promo-panel" aria-label="Nouvelle collection">
            <button type="button" className="promo-ad-trigger" onClick={() => { setPromoSlideIndex(0); setPromoModalOpen(true); }} aria-label="Découvrir la nouvelle collection">
              <span className={promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.original ? "promo-ad-art promo-ad-art-original" : "promo-ad-art"}>
                {promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.image && !promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.original
                  ? <img src={promoSlides[promoSlideIndex % promoSlides.length].image} alt="" />
                  : null}
                <span className="promo-ad-shade" />
                {!promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.original && <span className="promo-ad-copy">
                  <small>STYLE BY CARO · NOUVEAUTÉS</small>
                  <strong>{promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.title || "Sélection du moment"}</strong>
                  <em>{promoSlides[promoSlideIndex % Math.max(1, promoSlides.length)]?.subtitle || "L’élégance au quotidien"}</em>
                  {promoSlideIndex !== 0 && <span className="promo-ad-cta">DÉCOUVRIR <ArrowRight size={13} /></span>}
                </span>}
              </span>
              <span className="promo-ad-dots" aria-hidden="true">{[0,1,2].map((dot) => <i key={dot} className={dot === promoSlideIndex ? "active" : ""} />)}</span>
            </button>
          </aside>
        </section>

        {stylistOpen && <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setStylistOpen(false);}} style={{position:"fixed",inset:0,zIndex:1500,background:"rgba(12,20,34,.68)",display:"flex",alignItems:"center",justifyContent:"center",padding:14,overflowY:"auto"}}>
          <section role="dialog" aria-modal="true" aria-label="Mon conseil style" style={{width:"min(680px,100%)",maxHeight:"92vh",overflowY:"auto",background:"#fff",borderRadius:16,padding:22,color:"#172033"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><small style={{color:"#9a753b",fontWeight:800,letterSpacing:1}}>STYLISTE PERSONNEL</small><h2 style={{margin:"5px 0",color:"#14294b"}}>Quelle tenue recherchez-vous ?</h2></div><button type="button" onClick={()=>setStylistOpen(false)} aria-label="Fermer" style={{border:0,background:"#f1f3f6",borderRadius:"50%",width:38,height:38,fontSize:22,cursor:"pointer"}}>×</button></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginTop:18}}>
              <label style={{fontSize:13,fontWeight:700,color:"#536176"}}>Occasion<select value={stylistOccasion} onChange={e=>setStylistOccasion(e.target.value)} style={{display:"block",width:"100%",marginTop:7,padding:11,border:"1px solid #dce1e8",borderRadius:8,background:"#fff"}}>{["Quotidien","Travail","Cérémonie","Sortie","Soirée"].map(x=><option key={x}>{x}</option>)}</select></label>
              <label style={{fontSize:13,fontWeight:700,color:"#536176"}}>Style souhaité<select value={stylistStyle} onChange={e=>setStylistStyle(e.target.value)} style={{display:"block",width:"100%",marginTop:7,padding:11,border:"1px solid #dce1e8",borderRadius:8,background:"#fff"}}>{["Élégant","Décontracté","Chic","Moderne","Classique"].map(x=><option key={x}>{x}</option>)}</select></label>
              <label style={{fontSize:13,fontWeight:700,color:"#536176"}}>Prix maximum par article (F CFA)<input type="number" min="0" step="1000" value={stylistBudget} onChange={e=>setStylistBudget(e.target.value)} style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:7,padding:11,border:"1px solid #dce1e8",borderRadius:8}}/></label>
            </div>
            <p style={{fontSize:12,color:"#788396",margin:"14px 0"}}>Sélection basée sur les articles réellement enregistrés et disponibles. Le conseil ne remplace pas un essayage.</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(135px,1fr))",gap:12}}>
              {stylistRecommendations.map(p=><article key={p.id} style={{padding:8,border:"1px solid #e5e8ee",borderRadius:10,background:"#fff",color:"#14294b"}}>
                <button type="button" onClick={()=>{setStylistOpen(false);openProductDetails(p);}} style={{display:"block",width:"100%",textAlign:"left",padding:0,border:0,background:"transparent",cursor:"pointer",color:"inherit"}}>
                  {(p.images?.[0]||p.image_url)?<img src={p.images?.[0]||p.image_url} alt={p.name} style={{width:"100%",height:145,objectFit:"contain",background:"#f7f7f7",borderRadius:7}}/>:<div style={{height:145,display:"grid",placeItems:"center",background:"#f5f6f8",borderRadius:7}}><ShoppingBag/></div>}
                  <b style={{display:"block",fontSize:12,marginTop:7}}>{p.name}</b><strong style={{display:"block",fontSize:13,marginTop:4}}>{money(p.price)}</strong><small style={{display:"block",color:"#28764a",marginTop:3}}>{Number(p.stock)} disponible(s)</small>
                </button>
                <button type="button" onClick={()=>addToCart(p.id)} style={{width:"100%",marginTop:9,padding:"9px 7px",border:0,borderRadius:7,background:"#14294b",color:"#fff",fontSize:11,fontWeight:700,cursor:"pointer"}}>Ajouter au panier</button>
              </article>)}
            </div>
            {stylistRecommendations.length===0&&<p style={{padding:18,background:"#f7f8fa",borderRadius:9,color:"#667085",fontSize:13}}>Aucun article disponible dans ce budget pour le moment. Augmentez le budget ou consultez toutes les collections.</p>}
            <p style={{fontSize:11,color:"#8a93a2",marginBottom:0}}>Votre choix : {stylistOccasion} · {stylistStyle}. Les suggestions affichées respectent le budget et le stock actuel.</p>
          </section>
        </div>}

        {outfitOpen && <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setOutfitOpen(false);}} style={{position:"fixed",inset:0,zIndex:1500,background:"rgba(12,20,34,.7)",display:"flex",alignItems:"center",justifyContent:"center",padding:14,overflowY:"auto"}}>
          <section role="dialog" aria-modal="true" aria-label="Composer ma tenue" style={{width:"min(760px,100%)",maxHeight:"92vh",overflowY:"auto",background:"#fff",borderRadius:16,padding:22,color:"#172033"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><small style={{color:"#9a753b",fontWeight:800,letterSpacing:1}}>L'ATELIER DE STYLE</small><h2 style={{margin:"5px 0",color:"#14294b"}}>Composez votre look</h2></div><button type="button" onClick={()=>setOutfitOpen(false)} aria-label="Fermer" style={{border:0,background:"#f1f3f6",borderRadius:"50%",width:38,height:38,fontSize:22,cursor:"pointer"}}>×</button></div>
            <p style={{fontSize:13,color:"#667085"}}>Choisissez une pièce dans chaque catégorie. Seuls les articles réels en stock sont proposés.</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12}}>
              {([{key:"haut",label:"Haut",terms:["top","chemise","blouse","t-shirt"]},{key:"bas",label:"Bas",terms:["pantalon","jupe","short"]},{key:"robe",label:"Robe ou ensemble",terms:["robe","ensemble"]},{key:"chaussures",label:"Chaussures",terms:["chaussure","sandale","talon","basket"]},{key:"accessoire",label:"Accessoire",terms:["accessoire","sac","bijou","ceinture"]},{key:"veste",label:"Veste",terms:["veste","blazer","manteau"]}] as const).map(slot=>{
                const options=shopProducts.filter(p=>p.real&&Number(p.stock)>0&&slot.terms.some(term=>(p.category+" "+p.name).toLocaleLowerCase("fr").includes(term)));
                return <label key={slot.key} style={{fontSize:13,fontWeight:700,color:"#536176"}}>{slot.label}
                  <select value={outfitSelection[slot.key]||""} onChange={e=>setOutfitSelection(current=>({...current,[slot.key]:e.target.value}))} style={{display:"block",width:"100%",marginTop:7,padding:11,border:"1px solid #dce1e8",borderRadius:8,background:"#fff",fontWeight:400}}>
                    <option value="">Ne pas ajouter</option>{options.map(p=><option key={p.id} value={p.id}>{p.name} — {money(p.price)}{p.color?" · "+p.color:""}</option>)}
                  </select>
                  {outfitSelection[slot.key]&&(()=>{const p=options.find(item=>item.id===outfitSelection[slot.key]);return p?(<small style={{display:"block",marginTop:5,color:"#28764a"}}>{p.stock} disponible(s)</small>):null})()}
                </label>;
              })}
            </div>
            <div style={{marginTop:18,padding:16,borderRadius:10,background:"#f7f4ee",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><small style={{color:"#7b8797"}}>TOTAL DE VOTRE TENUE</small><strong style={{display:"block",fontSize:23,color:"#14294b"}}>{money(shopProducts.filter(p=>Object.values(outfitSelection).includes(p.id)).reduce((sum,p)=>sum+p.price,0))}</strong><small style={{color:"#7b8797"}}>{new Set(Object.values(outfitSelection).filter(Boolean)).size} article(s) sélectionné(s)</small></div><button type="button" disabled={!Object.values(outfitSelection).some(Boolean)} onClick={()=>{const ids=[...new Set(Object.values(outfitSelection).filter(Boolean))];const validIds=ids.filter(id=>{const product=shopProducts.find(item=>item.id===id);return Boolean(product?.real&&Number(product.stock)>cart.filter(item=>item===id).length);});if(!validIds.length){notify("Les articles sélectionnés ne sont plus disponibles en quantité suffisante.");return;}setCart(current=>[...current,...validIds.filter(id=>!current.includes(id))]);setOutfitOpen(false);setPanel("cart");notify(validIds.length===ids.length?"Votre sélection a été ajoutée au panier.":"Seuls les articles encore disponibles ont été ajoutés au panier.");}} style={{border:0,borderRadius:8,padding:"12px 18px",background:"#14294b",color:"#fff",fontWeight:700,cursor:"pointer",opacity:Object.values(outfitSelection).some(Boolean)?1:.45}}>Ajouter la tenue au panier</button></div>
            <p style={{fontSize:11,color:"#8993a3",lineHeight:1.5}}>Les articles restent soumis à la disponibilité au moment de la confirmation par la boutique. Vous pouvez modifier votre sélection avant de commander.</p>
          </section>
        </div>}

        <div className="content-area">
          <section className="categories" id="collections" aria-label="Nos catégories">
            <div className="categories-track">
            {[0, 1].flatMap((copy) => availableCategories.map((item) => (
              <button type="button"
                className={category === item.name ? "category-tile selected" : "category-tile"}
                key={`${copy}-${item.name}`}
                style={item.x === null ? { backgroundImage: "none", backgroundColor: "#fff", border: "1px solid #e4e7ed", display: "grid", placeItems: "center", padding: "8px", color: "#14294b", fontWeight: 700, fontSize: "clamp(11px, .9cqw, 14px)" } as CSSProperties : { "--sprite-x": `-${item.x / 15.36}cqw` } as CSSProperties}
                onClick={() => { setCategory((current) => current === item.name ? "" : item.name); }}
                aria-pressed={category === item.name}
                aria-label={item.name}
              >{item.x === null ? item.name : null}</button>
            )))}
            </div>
          </section>

          <div className="shop-layout">
            <section className="products-section" id="produits">
              <div className="section-heading">
                <h2>{category || "Nos Produits Phares"}</h2>
                <button type="button" onClick={() => { setCategory(""); setQuery(""); }}>Voir tout <ArrowRight size={15} /></button>
              </div>
              <div className="product-grid">
                {displayProducts.map((product) => {
                  const variants = product.variants || [];
                  const selectedVariant = variants.length ? variants[hoveredProductId === product.id ? hoverVariantIndex % variants.length : 0] : product;
                  return (
                  <article className="product-card" key={product.id} style={{ position: "relative" }} onMouseEnter={() => { setHoveredProductId(product.id); setHoverVariantIndex(0); setHoverGalleryIndex(0); }} onMouseLeave={() => setHoveredProductId(null)}>
                    <button type="button" className={selectedVariant.images?.[hoverGalleryIndex] || selectedVariant.image_url ? "product-image has-real-photo" : "product-image"} style={{ "--product-x": `-${selectedVariant.spriteX / 15.36}cqw`, backgroundImage: (selectedVariant.images?.[hoverGalleryIndex] || selectedVariant.image_url) ? `url("${selectedVariant.images?.[hoverGalleryIndex] || selectedVariant.image_url}")` : undefined } as CSSProperties} onClick={() => openProductDetails(product, variants.length ? hoverVariantIndex % variants.length : 0)} aria-label={`Voir les détails de ${product.name}`}>
                      {(selectedVariant.images?.[hoverGalleryIndex] || selectedVariant.image_url) && <img className="product-photo" src={selectedVariant.images?.[hoverGalleryIndex] || selectedVariant.image_url} alt={product.name + (selectedVariant.color ? " · " + selectedVariant.color : "")} loading="lazy" />}
                      {selectedVariant.discount && <span className="discount">{selectedVariant.discount}</span>}
                    </button>
                    {hoveredProductId === product.id && variants.length > 1 && <div role="status" style={{ position: "absolute", zIndex: 20, top: 12, left: 12, right: 12, padding: 10, borderRadius: 12, background: "rgba(255,255,255,.97)", boxShadow: "0 10px 30px rgba(20,41,75,.2)", border: "1px solid #e7eaf0", pointerEvents: "auto" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {(selectedVariant.images?.[hoverGalleryIndex]||selectedVariant.image_url) && <img src={selectedVariant.images?.[hoverGalleryIndex]||selectedVariant.image_url} alt={selectedVariant.color || product.name} style={{ width: 58, height: 70, objectFit: "cover", borderRadius: 8 }} />}
                        <div style={{ minWidth: 0 }}><b style={{ display: "block", fontSize: 12, color: "#14294b" }}>{selectedVariant.color}</b><span style={{ display: "block", fontSize: 10, color: "#748094", marginTop: 4 }}>Disponible · {selectedVariant.stock} en stock</span><strong style={{ display: "block", fontSize: 12, marginTop: 5 }}>{money(selectedVariant.price)}</strong></div>
                      </div>
                      {(selectedVariant.images?.length||0)>1 && <div style={{display:"flex",gap:6,overflowX:"auto",marginTop:9,paddingBottom:2}}>{selectedVariant.images!.slice(0,8).map((url,index)=><button key={url} type="button" aria-label={"Afficher la photo "+(index+1)} onClick={(event)=>{event.stopPropagation();setHoverGalleryIndex(index);}} style={{padding:0,border:hoverGalleryIndex===index?"2px solid #14294b":"1px solid #dfe4eb",borderRadius:6,overflow:"hidden",background:"#fff",flex:"0 0 auto"}}><img src={url} alt="" style={{width:34,height:42,objectFit:"cover",display:"block"}}/></button>)}</div>}
                      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 9 }}>{variants.map((variant, index) => <button key={variant.id} type="button" title={variant.color} aria-label={"Voir la couleur " + variant.color} onClick={(event) => { event.stopPropagation(); setHoverVariantIndex(index); }} style={{ width: 19, height: 19, borderRadius: "50%", border: index === (hoverVariantIndex % variants.length) ? "2px solid #14294b" : "1px solid #cbd2dc", background: ({noir:"#171717",blanc:"#fff",rouge:"#c62828",bleu:"#2463a6",vert:"#28734d",beige:"#d9c6a5",rose:"#d98fa8",marron:"#795548",gris:"#9299a3"} as Record<string,string>)[variant.color?.trim().toLocaleLowerCase("fr") || ""] || "linear-gradient(135deg,#ddd,#888)", cursor: "pointer" }} />)}</div>
                    </div>}
                    <button type="button" className={favorites.includes(product.id) ? "favorite active" : "favorite"} onClick={() => toggleFavorite(product.id)} aria-label={favorites.includes(product.id) ? "Retirer des favoris" : "Ajouter aux favoris"} aria-pressed={favorites.includes(product.id)}>
                      <Heart size={19} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                    </button>
                    <button type="button" className="product-info" onClick={() => openProductDetails(product, variants.length ? hoverVariantIndex % variants.length : 0)}>
                      <span className="product-name">{product.name}{selectedVariant.color ? " · " + selectedVariant.color : ""}</span>
                      <span className="price-row"><strong>{money(selectedVariant.price)}</strong>{selectedVariant.oldPrice && <del>{money(selectedVariant.oldPrice)}</del>}</span>
                    </button>
                  </article>
                  );
                })}
              </div>
              {visibleProducts.length === 0 && <div className="empty-state" role="status">{shopProducts.length === 0 && catalogError ? <><p>{catalogError}</p><button type="button" onClick={() => setCatalogRetry(value => value + 1)}>Réessayer</button></> : shopProducts.length === 0 ? "Aucun article n’est encore publié. Les nouveaux articles apparaîtront ici dès leur ajout dans l’administration." : "Aucun article ne correspond à cette sélection."}</div>}

            </section>
            {customerAccount && <section aria-label="Mon programme fidélité" style={{margin:"28px 0 10px",padding:"20px",border:"1px solid #e8dfcf",borderRadius:12,background:"linear-gradient(135deg,#fffdf8,#f8f5ee)"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginBottom:12}}>
                <div><small style={{fontSize:10,letterSpacing:".14em",fontWeight:800,color:"#a17c3d"}}>STYLE BY CARO</small><h2 style={{margin:"5px 0 0",fontSize:20,color:"#14294b"}}>Mon espace fidélité</h2><p style={{margin:"5px 0 0",fontSize:12,color:"#788396"}}>Retrouvez ici votre progression et vos achats cumulés.</p></div>
                <button type="button" onClick={()=>openPanel("account")} style={{border:"1px solid #b58b43",background:"#fff",color:"#80602e",borderRadius:7,padding:"9px 13px",fontWeight:700,cursor:"pointer"}}>Mon compte</button>
              </div>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <div style={{background:"#fff",borderRadius:9,padding:12,flex:"1 1 140px"}}><small style={{color:"#788396"}}>Points fidélité</small><b style={{display:"block",fontSize:22,color:"#14294b"}}>{customerAccount.loyalty_points||0}</b></div>
                <div style={{background:"#fff",borderRadius:9,padding:12,flex:"1 1 140px"}}><small style={{color:"#788396"}}>Achats cumulés</small><b style={{display:"block",fontSize:20,color:"#14294b"}}>{money(Number(customerAccount.lifetime_spend)||0)}</b></div>
                <div style={{background:"#fff",borderRadius:9,padding:12,flex:"1 1 140px"}}><small style={{color:"#788396"}}>Statut fidélité</small><b style={{display:"block",fontSize:18,color:"#14294b",marginTop:3}}>{customerAccount.loyalty_tier||"Fidèle"}</b></div>
              </div>
            </section>}
          </div>

        </div>
            <div className="style-tools-after-products" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,360px),1fr))",gap:16,margin:"28px 0 18px"}}>
<section aria-label="Conseil style personnalisé" style={{margin:"22px auto",maxWidth:1180,padding:"22px 24px",borderRadius:16,background:"#f7f4ee",display:"flex",alignItems:"center",justifyContent:"space-between",gap:18,flexWrap:"wrap",border:"1px solid #e8dfcf"}}>
          <div style={{minWidth:220,flex:"1 1 300px"}}>
            <small style={{letterSpacing:1.5,color:"#9a753b",fontWeight:800}}>LE CONSEIL STYLE BY CARO</small>
            <h2 style={{margin:"7px 0",fontSize:"clamp(20px,3vw,27px)",color:"#14294b"}}>Votre style, votre occasion, votre sélection.</h2>
            <p style={{margin:0,color:"#667085",fontSize:14,lineHeight:1.6}}>Répondez à trois petites questions pour découvrir des articles disponibles dans la boutique.</p>
          </div>
          <button type="button" onClick={()=>setStylistOpen(true)} style={{border:0,borderRadius:8,padding:"13px 20px",background:"#14294b",color:"#fff",fontWeight:700,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:9}}>Trouver ma tenue <ArrowRight size={17}/></button>
        </section>
<section aria-label="Composer une tenue" style={{margin:"18px auto 24px",maxWidth:1180,padding:"22px 24px",borderRadius:16,background:"#fff",border:"1px solid #e7e2d8",display:"flex",alignItems:"center",justifyContent:"space-between",gap:18,flexWrap:"wrap"}}>
          <div style={{minWidth:220,flex:"1 1 300px"}}><small style={{letterSpacing:1.5,color:"#9a753b",fontWeight:800}}>L'ATELIER DE STYLE</small><h2 style={{margin:"7px 0",fontSize:"clamp(20px,3vw,26px)",color:"#14294b"}}>Composez votre tenue complète</h2><p style={{margin:0,color:"#667085",fontSize:14,lineHeight:1.6}}>Associez des pièces de la boutique, visualisez le budget et ajoutez votre sélection au panier.</p></div>
          <button type="button" onClick={()=>setOutfitOpen(true)} style={{border:0,borderRadius:8,padding:"13px 20px",background:"#14294b",color:"#fff",fontWeight:700,cursor:"pointer"}}>Composer ma tenue <ArrowRight size={16}/></button>
        </section>
            </div>
      </main>

      {promoModalOpen && <div className="promo-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPromoModalOpen(false); }}>
        <section className="promo-modal" role="dialog" aria-modal="true" aria-labelledby="promo-modal-title">
          <button type="button" className="promo-modal-close" onClick={() => setPromoModalOpen(false)} aria-label="Fermer"><X /></button>
          <div className="promo-modal-heading"><small>STYLE BY CARO · SÉLECTION DU MOMENT</small><h2 id="promo-modal-title">Nouvelle collection</h2><p>Trois inspirations mises en avant automatiquement à partir des photos de la boutique.</p></div>
          <div className="promo-modal-grid">
            {promoSlides.slice(0, 3).map((slide, index) => (
              <article className={index === promoSlideIndex ? "promo-modal-card active" : "promo-modal-card"} key={slide.id}>
                <button type="button" className="promo-modal-image" onClick={() => setPromoSlideIndex(index)} aria-label={"Afficher "+slide.title}>
                  {slide.original ? <span className="promo-modal-original" /> : slide.image ? <img src={slide.image} alt={slide.title} /> : <span className="promo-modal-placeholder">Style By Caro</span>}
                  <span className="promo-modal-number">0{index + 1}</span>
                </button>
                <div className="promo-modal-card-copy"><small>{slide.subtitle}</small><strong>{slide.title}</strong>{slide.product && <b>{money(slide.product.price)}</b>}
                  {slide.product && <button type="button" onClick={() => { setPromoModalOpen(false); openProductDetails(slide.product!); }}>Voir l’article <ArrowRight size={14} /></button>}
                </div>
              </article>
            ))}
          </div>
          <div className="promo-modal-footer"><span>Défilement automatique · 5 secondes par visuel · Sélection renouvelée chaque jour</span><button type="button" onClick={() => { setPromoModalOpen(false); scrollTo("produits"); }}>Voir tous les produits <ArrowRight size={16} /></button></div>
        </section>
      </div>}

      {aboutOpen && <div className="info-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setAboutOpen(false); }}>
        <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
          <button type="button" className="info-modal-close" onClick={() => setAboutOpen(false)} aria-label="Fermer"><X /></button>
          <span className="info-modal-kicker">STYLE BY CARO</span><h2 id="about-title">À propos de la boutique</h2>
          <p>Style By Caro propose la vente en gros et au détail de vêtements et accessoires : tee-shirts, polos, sacs, gaines amincissantes et divers.</p>
          <p>Notre ambition : rendre la mode féminine accessible, avec un service de proximité depuis Bouaké et des commandes dans toute la Côte d’Ivoire.</p>
          <div className="info-modal-contact"><a href="tel:+2250789469620">07 89 46 96 20</a><a href="tel:+2250554067171">05 54 06 71 71</a></div>
        </section>
      </div>}

      <section className="customer-reviews" id="avis-clients" aria-labelledby="customer-reviews-title">
        <div className="reviews-heading">
          <span className="reviews-kicker">VOTRE EXPÉRIENCE COMPTE</span>
          <h2 id="customer-reviews-title">Avis clients</h2>
          <p>Les retours sur votre expérience chez Style By Caro.</p>
          <button type="button" className="review-open-button" style={{marginTop:14,padding:"12px 22px",borderRadius:4,border:"1px solid #b58b43",background:"#b58b43",color:"#fff",fontWeight:700,cursor:"pointer",letterSpacing:".02em"}} aria-expanded={reviewFormOpen} aria-controls="review-submission-form" onClick={()=>setReviewFormOpen(open=>!open)}>{reviewFormOpen?"Fermer le formulaire":"Laisser un avis"}</button>
        </div>
        {reviews.length>0 && <div className="review-list" aria-label="Avis approuvés">
          {reviews.map(review=><article className="review-entry" key={review.id}>
            <div className="review-entry-top"><strong>{review.display_name}</strong><span className="review-entry-stars" aria-label={`${review.rating} étoiles sur 5`}>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span></div>
            <p>{review.comment}</p>
            <time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString("fr-FR")}</time>
          </article>)}
        </div>}
        {reviewFormOpen && <form id="review-submission-form" className="review-form" onSubmit={submitReview}>
          <h3>Donnez votre avis</h3>
          <p>Votre avis sera vérifié par la boutique avant sa publication.</p>
          <label>Votre nom<input value={reviewForm.display_name} onChange={event=>setReviewForm(current=>({...current,display_name:event.target.value}))} minLength={2} maxLength={60} required placeholder="Nom ou prénom" /></label>
          <fieldset className="review-rating-field"><legend>Votre note</legend><div role="group" aria-label="Choisir une note de 1 à 5 étoiles">{[1,2,3,4,5].map(value=><button type="button" key={value} className={value<=reviewForm.rating?"selected":""} aria-label={`${value} étoile${value>1?"s":""}`} aria-pressed={reviewForm.rating===value} onClick={()=>setReviewForm(current=>({...current,rating:value}))}>★</button>)}</div></fieldset>
          <label>Votre commentaire<textarea value={reviewForm.comment} onChange={event=>setReviewForm(current=>({...current,comment:event.target.value}))} minLength={10} maxLength={1000} required rows={3} placeholder="Décrivez votre expérience (10 caractères minimum)..." /></label>
          <input className="review-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" value={reviewForm.website} onChange={event=>setReviewForm(current=>({...current,website:event.target.value}))} />
          <button className="review-submit" type="submit" disabled={reviewSending}>{reviewSending?"Envoi…":"Envoyer mon avis"}</button>
          {reviewFeedback && <p className="review-feedback" role="status">{reviewFeedback}</p>}
        </form>}
      </section>

      <footer className="site-footer" id="contact">
        <div className="footer-heading-row">
          <div className="footer-qr"><a className="qr-download" href="https://style-by-caro.pages.dev" target="_blank" rel="noreferrer" aria-label="Scanner pour ouvrir la boutique Style By Caro">
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=https%3A%2F%2Fstyle-by-caro.pages.dev" alt="QR code pour ouvrir la boutique Style By Caro" loading="lazy" />
            <strong>SCANNER</strong>
            <span>Accéder à la boutique</span>
          </a></div>
          <div className="footer-identity">
            <div className="footer-brand"><span className="footer-monogram">SC</span><span>Style By Caro</span></div>
            <p className="footer-tagline">Mode&nbsp; • &nbsp;Élégance&nbsp; • &nbsp;Confiance</p>
          </div>
        </div>
        <div className="footer-trust-row">
          <span><MapPin size={19} /> Bouaké, Côte d’Ivoire</span>
          <span><Truck size={21} /> Livraison partout en CI</span>
          <span><ShieldCheck size={21} /> Paiement sécurisé</span>
        </div>
        <section aria-labelledby="footer-social-title" style={{padding:"22px 0",borderTop:"1px solid rgba(255,255,255,.14)",borderBottom:"1px solid rgba(255,255,255,.14)",margin:"18px 0"}}>
          <h3 id="footer-social-title" style={{margin:"0 0 14px",fontSize:15,letterSpacing:".04em"}}>Nous suivre</h3>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
            <a href="https://www.tiktok.com/search?q=Style%20By%20Caro" target="_blank" rel="noreferrer" aria-label="Rechercher Style By Caro sur TikTok" style={{display:"inline-flex",alignItems:"center",gap:8,padding:"9px 13px",border:"1px solid rgba(255,255,255,.28)",borderRadius:30,color:"inherit",textDecoration:"none"}}><img src="https://cdn.simpleicons.org/tiktok/FFFFFF" alt="" width="19" height="19" loading="lazy" /><span>TikTok</span></a>
            <a href="https://www.facebook.com/search/top?q=Style%20By%20Caro" target="_blank" rel="noreferrer" aria-label="Rechercher Style By Caro sur Facebook" style={{display:"inline-flex",alignItems:"center",gap:8,padding:"9px 13px",border:"1px solid rgba(255,255,255,.28)",borderRadius:30,color:"inherit",textDecoration:"none"}}><img src="https://cdn.simpleicons.org/facebook/FFFFFF" alt="" width="19" height="19" loading="lazy" /><span>Facebook</span></a>
            <a href="https://wa.me/2250789469620" target="_blank" rel="noreferrer" aria-label="Contacter Style By Caro sur WhatsApp" style={{display:"inline-flex",alignItems:"center",gap:8,padding:"9px 13px",border:"1px solid rgba(255,255,255,.28)",borderRadius:30,color:"inherit",textDecoration:"none"}}><img src="https://cdn.simpleicons.org/whatsapp/FFFFFF" alt="" width="19" height="19" loading="lazy" /><span>WhatsApp</span></a>
            <a href="https://www.instagram.com/explore/search/keyword/?q=Style%20By%20Caro" target="_blank" rel="noreferrer" aria-label="Rechercher Style By Caro sur Instagram" style={{display:"inline-flex",alignItems:"center",gap:8,padding:"9px 13px",border:"1px solid rgba(255,255,255,.28)",borderRadius:30,color:"inherit",textDecoration:"none"}}><img src="https://cdn.simpleicons.org/instagram/FFFFFF" alt="" width="19" height="19" loading="lazy" /><span>Instagram</span></a>
            <a href="https://www.snapchat.com/explore" target="_blank" rel="noreferrer" aria-label="Découvrir Snapchat" style={{display:"inline-flex",alignItems:"center",gap:8,padding:"9px 13px",border:"1px solid rgba(255,255,255,.28)",borderRadius:30,color:"inherit",textDecoration:"none"}}><img src="https://cdn.simpleicons.org/snapchat/FFFFFF" alt="" width="19" height="19" loading="lazy" /><span>Snapchat</span></a>
          </div>
        </section>
        <div className="footer-partners-payments">
          <section className="footer-partner-section" aria-labelledby="footer-partners-title">
            <h3 id="footer-partners-title">Nos partenaires</h3>
            <div className="footer-brand-list">
              <a className="footer-brand-chip footer-glovo" href="https://glovoapp.com/" target="_blank" rel="noreferrer" aria-label="Glovo">Glovo</a>
              <a className="footer-brand-chip footer-yango" href="https://yango.com/" target="_blank" rel="noreferrer" aria-label="Yango">Yango</a>
              <a className="footer-xpoint" href="https://xpointfusion.org/" target="_blank" rel="noreferrer" aria-label="XpointFusion.org">
                <img className="footer-xpoint-logo" src="/xpointfusion-logo.png" alt="Logo XpointFusion.org" loading="lazy" />
              </a>
            </div>
          </section>
          <section className="footer-payment-section" aria-labelledby="footer-payments-title">
            <h3 id="footer-payments-title">Moyens de paiement</h3>
            <div className="footer-payment-list">
              <span className="payment-logo payment-orange">Orange <b>Money</b></span>
              <span className="payment-logo payment-moov">MOOV <b>Money</b></span>
              <span className="payment-logo payment-mtn"><b>MTN</b> MoMo</span>
              <span className="payment-logo payment-wave">wave</span>
              <span className="payment-logo payment-visa">VISA</span>
            </div>
          </section>
        </div>
        <div className="footer-contacts">
          <a href="tel:+2250789469620">07 89 46 96 20</a>
          <a href="tel:+2250554067171">05 54 06 71 71</a>
        </div>
        <small>© {new Date().getFullYear()} Style By Caro. Tous droits réservés.</small>
      </footer>\n\n      <footer className="mobile-bottom">
        <button type="button" onClick={() => scrollTo("accueil")}><span>⌂</span>Accueil</button>
        <button type="button" onClick={() => setCollectionsOpen((open) => !open)}><span>▦</span>Collections</button>
        <button type="button" onClick={() => openPanel("cart")}><span>♧</span>Panier <i>{cart.length}</i></button>
        <button type="button" onClick={() => openPanel("account")}><span>♙</span>Suivi</button>
      </footer>

      {panel && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
        <aside className="side-panel" role="dialog" aria-modal="true" aria-labelledby="side-panel-title">
          <div className="panel-head">
            <h2 id="side-panel-title">{panel === "cart" ? "Mon panier" : panel === "favorites" ? "Mes favoris" : "Compte client"}</h2>
            <button type="button" onClick={() => setPanel(null)} aria-label="Fermer"><X /></button>
          </div>
          {panel === "account" ? (
            <div style={{padding:20,overflowY:"auto"}}>
              {customerAccount?(
                <section style={{padding:15,border:"1px solid #e4e8ef",borderRadius:12,background:"#fafbfc",marginBottom:22}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",gap:10,flexWrap:"wrap"}}>
                    <div><small style={{fontSize:10,letterSpacing:".12em",fontWeight:800,color:"#9a7a42"}}>ESPACE CLIENT</small><h3 style={{margin:"6px 0",fontSize:18,color:"#14294b"}}>Bonjour {customerAccount.name||"et bienvenue"}</h3><p style={{fontSize:12,color:"#788396",margin:0}}>{customerAccount.email||"E-mail non renseigné"} · {customerAccount.phone||"Téléphone non renseigné"}</p></div>
                    <button type="button" onClick={()=>void logoutCustomer()} disabled={customerAuthBusy} style={{padding:"8px 11px",border:"1px solid #dfe4eb",borderRadius:8,background:"#fff",color:"#536176",cursor:"pointer"}}>Se déconnecter</button>
                  </div>
                  <div style={{display:"grid",gap:14,marginTop:16}}>
                    <form onSubmit={updateCustomerProfile} className="public-order-form" style={{marginTop:0,paddingTop:14,borderTop:"1px solid #e8ebf0"}}>
                      <h4 style={{fontSize:13,color:"#14294b",margin:"0 0 8px"}}>Mes coordonnées</h4>
                      {(!customerAccount.name||customerAccount.name==="Profil à compléter"||(!customerAccount.email&&!customerAccount.phone))&&<p style={{fontSize:12,color:"#8a6b35",margin:"0 0 10px"}}>Votre compte est actif. Vous pouvez compléter votre profil maintenant ou plus tard.</p>}
                      <label>Nom complet<input minLength={2} maxLength={120} value={customerProfileForm.name} onChange={e=>setCustomerProfileForm({...customerProfileForm,name:e.target.value})}/></label>
                      <label>Téléphone<input type="tel" value={customerProfileForm.phone} onChange={e=>setCustomerProfileForm({...customerProfileForm,phone:e.target.value})}/></label>
                      <label>Adresse e-mail<input type="email" value={customerProfileForm.email} onChange={e=>setCustomerProfileForm({...customerProfileForm,email:e.target.value})}/></label>
                      <button type="submit" disabled={customerProfileBusy}>{customerProfileBusy?"Enregistrement…":"Enregistrer mes coordonnées"}</button>
                      {customerProfileError&&<p role="alert" style={{fontSize:11,color:"#a52a21"}}>{customerProfileError}</p>}
                      {customerProfileNotice&&<p role="status" style={{fontSize:11,color:"#236b43"}}>{customerProfileNotice}</p>}
                    </form>
                    <form onSubmit={changeCustomerPassword} className="public-order-form" style={{marginTop:0,paddingTop:14,borderTop:"1px solid #e8ebf0"}}>
                      <h4 style={{fontSize:13,color:"#14294b",margin:"0 0 8px"}}>Sécurité du compte</h4>
                      <label>Mot de passe actuel<input required type="password" autoComplete="current-password" value={customerPasswordForm.current} onChange={e=>setCustomerPasswordForm({...customerPasswordForm,current:e.target.value})}/></label>
                      <label>Nouveau mot de passe<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={customerPasswordForm.next} onChange={e=>setCustomerPasswordForm({...customerPasswordForm,next:e.target.value})} placeholder="8 caractères minimum"/></label>
                      <button type="submit" disabled={customerPasswordBusy}>{customerPasswordBusy?"Mise à jour…":"Modifier mon mot de passe"}</button>
                      {customerPasswordError&&<p role="alert" style={{fontSize:11,color:"#a52a21"}}>{customerPasswordError}</p>}
                      {customerPasswordNotice&&<p role="status" style={{fontSize:11,color:"#236b43"}}>{customerPasswordNotice}</p>}
                    </form>
                  </div>
                  <section style={{marginTop:18,padding:12,border:"1px solid #e8ebf0",borderRadius:12,background:"#fff"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:8}}><h4 style={{fontSize:14,color:"#14294b",margin:0}}>Notifications <span style={{fontSize:11,color:"#9a753b"}}>({customerNotifications.filter(item=>!item.read_at).length} non lue(s))</span></h4>{customerNotifications.some(item=>!item.read_at)&&<button type="button" disabled={notificationBusy} onClick={()=>markCustomerNotification()} style={{border:0,background:"transparent",color:"#9a753b",fontSize:10,textDecoration:"underline",cursor:"pointer"}}>Tout marquer comme lu</button>}</div>
                    {customerNotifications.length?customerNotifications.map(item=><div key={item.id} style={{padding:"9px 0",borderTop:"1px solid #edf0f4",opacity:item.read_at?0.72:1}}>
                      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><b style={{fontSize:12,color:"#14294b"}}>{item.title}</b>{!item.read_at&&<span style={{width:7,height:7,borderRadius:10,background:"#c69a52",flexShrink:0}}/>}</div>
                      <p style={{fontSize:11,color:"#536176",margin:"4px 0"}}>{item.message}</p>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><time style={{fontSize:10,color:"#8993a3"}}>{new Date(item.created_at).toLocaleString("fr-FR")}</time>{!item.read_at&&<button type="button" disabled={notificationBusy} onClick={()=>markCustomerNotification(item.id)} style={{border:0,background:"transparent",color:"#9a753b",fontSize:10,cursor:"pointer"}}>Marquer comme lu</button>}</div>
                    </div>):<p style={{fontSize:11,color:"#788396",margin:0}}>Aucune notification pour le moment. Les mises à jour de vos commandes apparaîtront ici.</p>}
                  </section>
                  <h4 style={{fontSize:14,color:"#14294b",margin:"18px 0 8px"}}>Mes commandes</h4>
                  {customerOrders.length?customerOrders.map(order=><div key={order.id} style={{padding:"12px 0",borderTop:"1px solid #e8ebf0"}}>
                    <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><b style={{fontSize:12,color:"#14294b"}}>{order.order_number}</b><b style={{fontSize:12,color:"#9a753b"}}>{money(Number(order.total)||0)}</b></div><div style={{fontSize:10,color:order.delivery_fee_confirmed?"#28764a":"#9a6a20",marginTop:4}}>Livraison : {order.delivery_fee_confirmed?money(Number(order.delivery_fee)||0):"en attente de confirmation"} · {order.delivery_fee_confirmed?"Total confirmé":"Total provisoire"}</div>
                    <div style={{fontSize:11,color:"#788396",marginTop:4}}>{new Date(order.created_at).toLocaleDateString("fr-FR")} · {orderStatusLabel(order.status)} · {order.payment_status==="paid"?"Payé":"Paiement à régler"}</div>{order.estimated_delivery_at&&<div style={{fontSize:11,color:order.status!=="delivered"&&order.status!=="cancelled"&&new Date(order.estimated_delivery_at).getTime()<Date.now()?"#a13b2b":"#536176",marginTop:5,fontWeight:700}}>Livraison prévue : {new Date(order.estimated_delivery_at).toLocaleString("fr-FR")}{order.status!=="delivered"&&order.status!=="cancelled"&&new Date(order.estimated_delivery_at).getTime()<Date.now()?" · En retard":""}</div>}{order.delivered_at&&<div style={{fontSize:11,color:"#28764a",marginTop:4}}>Livrée le {new Date(order.delivered_at).toLocaleString("fr-FR")}</div>}
                    {(order.items||[]).map((item:any,index:number)=><div key={index} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,color:"#536176",marginTop:5}}><span>{item.product_name}</span><b>× {item.quantity}</b></div>)}
                    {(order.timeline||[]).length>0&&<div style={{marginTop:10,paddingTop:8,borderTop:"1px dashed #e4e8ef"}}><small style={{fontSize:10,fontWeight:700,color:"#9a753b"}}>HISTORIQUE DU SUIVI</small>{order.timeline.map((entry:any,index:number)=><div key={index} style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:10,color:"#667085",marginTop:5}}><span>{orderTimelineLabel(entry)}</span><time>{new Date(entry.changed_at).toLocaleString("fr-FR")}</time></div>)}</div>}
                  </div>):<p style={{fontSize:12,color:"#788396"}}>Aucune commande liée à ce compte pour le moment.</p>}
                </section>
              ):(
                <section style={{padding:15,border:"1px solid #e4e8ef",borderRadius:12,marginBottom:22}}>
                  <div style={{textAlign:"center",marginBottom:14}}><UserRound size={30} color="#9a753b"/><h3 style={{margin:"8px 0 4px",fontSize:17,color:"#14294b"}}>{customerAuthMode==="login"?"Connexion client":"Créer mon compte client"}</h3><p style={{margin:0,fontSize:12,color:"#788396"}}>Retrouvez vos commandes et vos informations personnelles.</p></div>
                  <form onSubmit={submitCustomerAuth} className="public-order-form" style={{marginTop:0}}>
                    <label>{customerAuthMode==="login"?"E-mail ou numéro de téléphone *":"E-mail ou numéro de téléphone *"}<input required type="text" autoComplete="username" value={customerAuthForm.identifier} onChange={e=>setCustomerAuthForm({...customerAuthForm,identifier:e.target.value})} placeholder="nom@exemple.com ou +225 07…"/></label>
                    <label>Mot de passe *<input required type="password" minLength={8} maxLength={128} autoComplete={customerAuthMode==="login"?"current-password":"new-password"} value={customerAuthForm.password} onChange={e=>setCustomerAuthForm({...customerAuthForm,password:e.target.value})} placeholder="8 caractères minimum"/></label>
                    <button type="submit" disabled={customerAuthBusy}>{customerAuthBusy?"Traitement…":customerAuthMode==="login"?"Se connecter":"Créer mon compte"}</button>
                  </form>
                  <button type="button" onClick={()=>{setCustomerAuthMode(mode=>mode==="login"?"register":"login");setCustomerAuthError("");setCustomerAuthNotice("");}} style={{width:"100%",marginTop:10,padding:9,border:0,background:"transparent",color:"#9a753b",fontWeight:700,cursor:"pointer"}}>{customerAuthMode==="login"?"Créer un compte client":"J’ai déjà un compte — me connecter"}</button>
                  {customerAuthError&&<p role="alert" style={{marginTop:10,padding:10,borderRadius:8,background:"#fff1ef",color:"#a52a21",fontSize:12}}>{customerAuthError}</p>}
                  {customerAuthNotice&&<p role="status" style={{marginTop:10,padding:10,borderRadius:8,background:"#edf8f1",color:"#236b43",fontSize:12}}>{customerAuthNotice}</p>}
                </section>
              )}
              <div style={{textAlign:"center",padding:"8px 0 18px"}}><h3 style={{margin:"10px 0 5px",color:"#172033",fontSize:15}}>Suivi sans compte</h3><p style={{margin:0,fontSize:12,color:"#788396"}}>Consultez l’avancement d’une commande avec son numéro et le téléphone utilisé.</p></div><form onSubmit={trackOrder} className="public-order-form" style={{marginTop:0}}><label>Numéro de commande *<input required value={trackingForm.order_number} onChange={e=>setTrackingForm({...trackingForm,order_number:e.target.value.toUpperCase()})} placeholder="SBC-CMD-20261208-ABC123"/></label><label>Téléphone utilisé lors de la commande *<input required type="tel" value={trackingForm.phone} onChange={e=>setTrackingForm({...trackingForm,phone:e.target.value})} placeholder="+225..."/></label><button type="submit" disabled={trackingBusy}>{trackingBusy?"Vérification…":"Consulter ma commande"}</button></form>{trackingError&&<p role="alert" style={{marginTop:14,padding:12,borderRadius:9,background:"#fff1ef",color:"#a52a21",fontSize:13}}>{trackingError}</p>}{trackingResult&&<div style={{marginTop:18,padding:16,border:"1px solid #e4e8ef",borderRadius:12,background:"#fafbfc"}}><small style={{color:"#788396"}}>COMMANDE {trackingResult.order_number}</small><h3 style={{margin:"8px 0",fontSize:18,color:"#14294b"}}>{orderStatusLabel(trackingResult.status)}</h3><p style={{fontSize:13,color:"#536176",margin:"5px 0"}}>Paiement : <b>{trackingResult.payment_status==="paid"?"Payé":"À régler à la boutique"}</b></p>{trackingResult.estimated_delivery_at&&<p style={{fontSize:12,color:trackingResult.status!=="delivered"&&trackingResult.status!=="cancelled"&&new Date(trackingResult.estimated_delivery_at).getTime()<Date.now()?"#a13b2b":"#536176",fontWeight:700,margin:"8px 0"}}>Livraison prévue : {new Date(trackingResult.estimated_delivery_at).toLocaleString("fr-FR")}{trackingResult.status!=="delivered"&&trackingResult.status!=="cancelled"&&new Date(trackingResult.estimated_delivery_at).getTime()<Date.now()?" · En retard":""}</p>}{trackingResult.delivered_at&&<p style={{fontSize:12,color:"#28764a",fontWeight:700,margin:"8px 0"}}>Commande livrée le {new Date(trackingResult.delivered_at).toLocaleString("fr-FR")}</p>}<div style={{marginTop:10,padding:10,background:"#fff",border:"1px solid #e4e8ef",borderRadius:8,fontSize:12,color:"#536176"}}><div style={{display:"flex",justifyContent:"space-between",gap:8}}><span>Sous-total des articles</span><b>{money(Number(trackingResult.subtotal)||0)}</b></div><div style={{display:"flex",justifyContent:"space-between",gap:8,marginTop:5}}><span>Frais de livraison</span><b>{trackingResult.delivery_fee_confirmed?money(Number(trackingResult.delivery_fee)||0):"À confirmer"}</b></div><div style={{display:"flex",justifyContent:"space-between",gap:8,borderTop:"1px solid #e4e8ef",paddingTop:7,marginTop:7,fontSize:14,color:"#14294b"}}><b>Total {trackingResult.delivery_fee_confirmed?"confirmé":"provisoire"}</b><b>{money(Number(trackingResult.total)||0)}</b></div></div><div style={{borderTop:"1px solid #e4e8ef",paddingTop:10,marginTop:10}}>{trackingResult.items?.map((item:any,index:number)=><div key={index} style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:13,padding:"5px 0",color:"#536176"}}><span>{item.product_name}</span><b>× {item.quantity}</b></div>)}</div>{(trackingResult.timeline||[]).length>0&&<div style={{borderTop:"1px solid #e4e8ef",paddingTop:10,marginTop:10}}><b style={{fontSize:11,color:"#9a753b"}}>HISTORIQUE DU SUIVI</b>{trackingResult.timeline.map((entry:any,index:number)=><div key={index} style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:11,color:"#667085",padding:"5px 0"}}><span>{orderTimelineLabel(entry)}</span><time>{new Date(entry.changed_at).toLocaleString("fr-FR")}</time></div>)}</div>}<a href={"https://wa.me/2250789469620?text="+encodeURIComponent("Bonjour Style By Caro, je souhaite une information sur ma commande "+trackingResult.order_number+". Statut affiché : "+orderStatusLabel(trackingResult.status)+".")} target="_blank" rel="noreferrer" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:12,width:"100%",padding:11,border:"1px solid #b9dfc8",borderRadius:8,background:"#f0faf3",color:"#216b3b",fontWeight:700,fontSize:12,textDecoration:"none"}}>Contacter la boutique sur WhatsApp à propos de cette commande</a><button type="button" onClick={()=>{setTrackingResult(null);setTrackingForm({order_number:"",phone:""});}} style={{marginTop:12,width:"100%",padding:10,border:"1px solid #dfe4eb",borderRadius:8,background:"#fff",color:"#536176",cursor:"pointer"}}>Vérifier une autre commande</button></div>}<p style={{fontSize:11,color:"#8993a3",lineHeight:1.5,marginTop:16}}>Pour protéger vos informations, le suivi exige le numéro exact de commande et le téléphone associé.</p></div>
          ) : (panel === "cart" ? cartProducts : favoriteProducts).length === 0 ? (
            <div className="panel-empty"><ShoppingBag size={36} /><h3>{panel === "cart" ? "Votre panier est vide" : "Aucun favori pour le moment"}</h3><p>Parcourez les articles et ajoutez ceux qui vous intéressent.</p><button type="button" onClick={() => { setPanel(null); scrollTo("produits"); }}>Découvrir les articles</button></div>
          ) : (
            <>
              <div className="panel-list">
                {(panel === "cart" ? cartProducts : favoriteProducts).map((product, index) => (
                  <div className="panel-product" key={`${product.id}-${index}`}>
                    <div className="mini-product-image" style={{ "--product-x": `-${product.spriteX / 15.36}cqw`, ...((product.images?.[0] || product.image_url) ? { backgroundImage: `url("${product.images?.[0] || product.image_url}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}) } as CSSProperties} />
                    <div style={{minWidth:0,flex:1}}><strong>{product.name}</strong>{(product.color||product.size)&&<small style={{display:"block",marginTop:3,color:"#718096",fontSize:11}}>{[product.color?`Couleur : ${product.color}`:"",product.size?`Taille : ${product.size}`:""].filter(Boolean).join(" · ")}</small>}{panel==="cart"?<><b style={{display:"block",marginTop:4}}>{money(product.price * cart.filter(id=>id===product.id).length)}</b><small style={{display:"block",marginTop:3,color:"#718096",fontSize:11}}>Sous-total · {money(product.price)} / unité</small><div style={{display:"flex",alignItems:"center",gap:10,marginTop:8}}><button type="button" aria-label={"Diminuer la quantité de "+product.name} onClick={()=>setCart(current=>{const position=current.indexOf(product.id);return position<0?current:current.filter((_,i)=>i!==position);})} style={{width:30,height:30,border:"1px solid #d9dee7",borderRadius:7,background:"#fff",cursor:"pointer",fontSize:18}}>−</button><b aria-live="polite">{cart.filter(id=>id===product.id).length}</b><button type="button" aria-label={"Augmenter la quantité de "+product.name} onClick={()=>addToCart(product.id)} style={{width:30,height:30,border:"1px solid #d9dee7",borderRadius:7,background:"#fff",cursor:"pointer",fontSize:18}}>+</button></div></>:<b style={{display:"block",marginTop:4}}>{money(product.price)}</b>}</div>
                    <button type="button" aria-label="Retirer" onClick={() => panel === "cart" ? setCart((current) => current.filter((id) => id !== product.id)) : setFavorites((current) => current.filter((id) => id !== product.id))}><X size={17} /></button>
                  </div>
                ))}
              </div>
              {panel === "cart" && cartComplementaryProducts.length>0 && <section style={{margin:"14px 0",padding:13,border:"1px solid #e8ebf0",borderRadius:10,background:"#fbfcfd"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:10}}><strong style={{fontSize:13,color:"#14294b"}}>Complétez votre look</strong><small style={{fontSize:10,color:"#7b8797"}}>Articles en stock</small></div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:9}}>
                  {cartComplementaryProducts.map(product=><article key={product.id} style={{minWidth:0,border:"1px solid #edf0f4",borderRadius:8,padding:7,background:"#fff"}}>
                    {(product.images?.[0]||product.image_url)?<img src={product.images?.[0]||product.image_url} alt={product.name} loading="lazy" style={{width:"100%",height:92,objectFit:"contain",background:"#f7f7f7",borderRadius:6}}/>:<div style={{height:92,display:"grid",placeItems:"center",background:"#f5f6f8",borderRadius:6}}><ShoppingBag size={20}/></div>}
                    <strong style={{display:"block",fontSize:11,marginTop:6,overflowWrap:"anywhere"}}>{product.name}</strong>
                    <b style={{display:"block",fontSize:12,marginTop:3,color:"#14294b"}}>{money(product.price)}</b>
                    <button type="button" onClick={()=>addToCart(product.id)} style={{width:"100%",marginTop:7,padding:"8px 5px",border:0,borderRadius:6,background:"#14294b",color:"#fff",fontSize:10,fontWeight:700,cursor:"pointer"}}>Ajouter</button>
                  </article>)}
                </div>
              </section>}
              {panel === "cart" && <div className="cart-total"><span>Total provisoire des articles</span><strong>{money(cartTotal)}</strong><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5,margin:"6px 0 12px"}}>Les frais de livraison ne sont pas inclus. La boutique les confirmera selon votre zone avant la remise de la commande.</p>{cartProducts.some(p=>!p.real)&&<p>Les articles de présentation ne sont pas commandables. Le catalogue réel sera disponible après ajout des produits dans l’administration.</p>}{cartProducts.length>0&&cartProducts.every(p=>p.real)&&<form onSubmit={submitPublicOrder} className="public-order-form"><h3>Coordonnées et livraison</h3><label>Nom complet *<input required minLength={2} maxLength={160} autoComplete="name" value={orderForm.name} onChange={e=>setOrderForm({...orderForm,name:e.target.value})}/></label><label>Téléphone *<input required type="tel" inputMode="tel" autoComplete="tel" minLength={8} maxLength={20} pattern="[+0-9\s().-]{8,20}" title="Saisissez un numéro valide avec indicatif si nécessaire." value={orderForm.phone} onChange={e=>setOrderForm({...orderForm,phone:e.target.value})} placeholder="+225..."/></label><label>E-mail<input type="email" maxLength={160} autoComplete="email" value={orderForm.email} onChange={e=>setOrderForm({...orderForm,email:e.target.value})}/></label><label>Quartier / zone de livraison<input value={orderForm.zone} onChange={e=>setOrderForm({...orderForm,zone:e.target.value})}/></label><label>Adresse / repère<input value={orderForm.address} onChange={e=>setOrderForm({...orderForm,address:e.target.value})}/></label><label>Précisions<textarea value={orderForm.notes} onChange={e=>setOrderForm({...orderForm,notes:e.target.value})}/></label><button type="submit" disabled={orderSending}>{orderSending?"Enregistrement...":"Valider ma commande"}</button><small>Aucun paiement en ligne n’est demandé. La boutique vous contacte pour confirmer la commande.</small></form>}</div>}
            </>
          )}
        </aside>
      </div>}

      {detailProductId && (() => {
        const base = shopProducts.find((item) => item.id === detailProductId);
        if (!base) return null;
        const detailVariants = base.variants || [base];
        const detailProduct = detailVariants[Math.min(detailVariantIndex, detailVariants.length - 1)];
        const detailImages = detailProduct.images?.length ? detailProduct.images : detailProduct.image_url ? [detailProduct.image_url] : [];
        const detailImage = detailImages[Math.min(detailImageIndex, Math.max(0, detailImages.length - 1))];
        return <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailProductId(null); }} style={{position:"fixed",inset:0,zIndex:1200,background:"rgba(12,20,34,.72)",display:"flex",alignItems:"center",justifyContent:"center",padding:16,overflowY:"auto"}}>
          <section role="dialog" aria-modal="true" aria-label={"Détails de "+base.name} style={{position:"relative",width:"min(920px,100%)",maxHeight:"min(92vh,900px)",overflowY:"auto",background:"#fff",borderRadius:18,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:24,padding:22,color:"#172033"}}>
            <button type="button" onClick={() => setDetailProductId(null)} aria-label="Fermer les détails" style={{position:"absolute",right:12,top:12,zIndex:2,width:42,height:42,border:0,borderRadius:"50%",background:"#f1f3f6",cursor:"pointer",fontSize:24}}>×</button>
            <div style={{minWidth:0}}>
              <div style={{height:420,maxHeight:"55vh",borderRadius:12,background:"#f5f6f8",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>{detailImage ? <img src={detailImage} alt={detailProduct.name} style={{width:"100%",height:"100%",objectFit:"contain"}}/> : <span style={{color:"#7a8493"}}>Photo non disponible</span>}</div>
              {detailImages.length>1 && <div style={{display:"flex",gap:8,overflowX:"auto",paddingTop:10}}>{detailImages.map((url,index)=><button key={url} type="button" onClick={()=>setDetailImageIndex(index)} aria-label={"Afficher la photo "+(index+1)} aria-pressed={detailImageIndex===index} style={{padding:2,border:detailImageIndex===index?"2px solid #14294b":"1px solid #d9dee7",borderRadius:8,background:"#fff",flex:"0 0 66px",height:78,cursor:"pointer"}}><img src={url} alt="" style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:5}}/></button>)}</div>}
            </div>
            <div style={{padding:"28px 4px 8px",display:"flex",flexDirection:"column",gap:15,minWidth:0}}>
              <small style={{color:"#748094",textTransform:"uppercase",letterSpacing:1}}>{detailProduct.category}</small>
              <h2 style={{fontSize:26,lineHeight:1.2,margin:0}}>{detailProduct.name}</h2>
              <div style={{display:"flex",alignItems:"baseline",gap:12,flexWrap:"wrap"}}><strong style={{fontSize:24,color:"#14294b"}}>{money(detailProduct.price)}</strong>{detailProduct.oldPrice&&<del style={{color:"#8993a3"}}>{money(detailProduct.oldPrice)}</del>}{detailProduct.discount&&<span style={{background:"#fff0ed",color:"#b43c2d",padding:"4px 8px",borderRadius:6,fontSize:12}}>{detailProduct.discount}</span>}</div>
              {detailVariants.length>1&&<div><b style={{display:"block",marginBottom:9,fontSize:14}}>Couleur : {detailProduct.color||"Non précisée"}</b><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{detailVariants.map((variant,index)=><button key={variant.id} type="button" onClick={()=>{setDetailVariantIndex(index);setDetailImageIndex(0);}} aria-pressed={detailVariantIndex===index} style={{border:detailVariantIndex===index?"2px solid #14294b":"1px solid #d8dee8",borderRadius:20,padding:"8px 13px",background:detailVariantIndex===index?"#edf2f8":"#fff",cursor:"pointer",fontSize:13}}>{variant.color||"Variante "+(index+1)}</button>)}</div></div>}
              {detailProduct.size&&<p style={{margin:0,fontSize:14}}>Taille : <b>{detailProduct.size}</b></p>}
              <button type="button" onClick={()=>setSizeGuideOpen(true)} style={{alignSelf:"flex-start",padding:"8px 0",border:0,background:"transparent",color:"#9a753b",fontWeight:700,textDecoration:"underline",cursor:"pointer"}}>Guide des tailles · Comment prendre mes mesures ?</button>
              <a href={"https://wa.me/2250789469620?text="+encodeURIComponent("Bonjour Style By Caro, je souhaite avoir des renseignements sur cet article : "+detailProduct.name+(detailProduct.color?" · Couleur : "+detailProduct.color:"")+(detailProduct.size?" · Taille : "+detailProduct.size:"")+".") } target="_blank" rel="noreferrer" style={{alignSelf:"flex-start",padding:"9px 13px",border:"1px solid #cfe8d8",borderRadius:8,background:"#f1faf4",color:"#216b3d",fontSize:13,fontWeight:700,textDecoration:"none"}}>Poser une question sur cet article via WhatsApp</a>
              <p style={{margin:0,fontSize:14,color:Number(detailProduct.stock)>0?"#237347":"#b43c2d"}}>{Number(detailProduct.stock)>0?"Disponible · "+detailProduct.stock+" en stock":"Rupture de stock"}</p>
              <div style={{marginTop:"auto",display:"flex",gap:10,flexWrap:"wrap"}}><button type="button" disabled={!detailProduct.real||Number(detailProduct.stock)<=0} onClick={()=>{if(addToCart(detailProduct.id))setDetailProductId(null);}} style={{minHeight:48,padding:"0 22px",border:0,borderRadius:9,background:"#14294b",color:"#fff",fontWeight:700,cursor:"pointer",opacity:(!detailProduct.real||Number(detailProduct.stock)<=0)?0.5:1}}>Ajouter au panier</button><button type="button" onClick={()=>toggleFavorite(detailProduct.id)} style={{minHeight:48,padding:"0 16px",border:"1px solid #d9dee7",borderRadius:9,background:"#fff",color:"#14294b",cursor:"pointer"}}>♡ Favoris</button></div>
              {detailProduct.real&&Number(detailProduct.stock)<=0&&<button type="button" onClick={()=>{setRestockProductId(detailProduct.id);setRestockForm({name:customerAccount?.name||"",email:customerAccount?.email||"",phone:customerAccount?.phone||""});setRestockFeedback("");setRestockOpen(true);}} style={{minHeight:44,padding:"0 16px",border:"1px solid #c9a96b",borderRadius:9,background:"#fbf8f1",color:"#73551e",fontWeight:750,cursor:"pointer"}}>M’avertir du retour en stock</button>}
              <small style={{color:"#788396",lineHeight:1.5}}>Les disponibilités affichées correspondent au stock enregistré par la boutique.</small>
            </div>
          </section>
        </div>;
      })()}
      {restockOpen && <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setRestockOpen(false);}} style={{position:"fixed",inset:0,zIndex:1750,background:"rgba(12,20,34,.72)",display:"flex",alignItems:"center",justifyContent:"center",padding:16,overflowY:"auto"}}>
        <section role="dialog" aria-modal="true" aria-labelledby="restock-title" style={{width:"min(470px,100%)",background:"#fff",borderRadius:16,padding:24,color:"#172033"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><small style={{letterSpacing:1.2,color:"#9a753b",fontWeight:800}}>ALERTE DISPONIBILITÉ</small><h2 id="restock-title" style={{margin:"6px 0",color:"#14294b"}}>Prévenez-moi au retour</h2></div><button type="button" onClick={()=>setRestockOpen(false)} aria-label="Fermer" style={{border:0,borderRadius:"50%",width:36,height:36,background:"#f1f3f6",fontSize:22,cursor:"pointer"}}>×</button></div>
          <p style={{fontSize:13,color:"#667085",lineHeight:1.6}}>Laissez au moins un moyen de contact. Si vous êtes connecté, une notification apparaîtra aussi dans votre compte client lorsque le stock sera réapprovisionné.</p>
          <form onSubmit={submitRestockRequest} style={{display:"grid",gap:11}}>
            <label style={{fontSize:12,fontWeight:700,color:"#536176"}}>Nom (facultatif)<input value={restockForm.name} onChange={e=>setRestockForm({...restockForm,name:e.target.value})} style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:11,border:"1px solid #dce1e8",borderRadius:8}}/></label>
            <label style={{fontSize:12,fontWeight:700,color:"#536176"}}>E-mail<input type="email" value={restockForm.email} onChange={e=>setRestockForm({...restockForm,email:e.target.value})} placeholder="nom@exemple.com" style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:11,border:"1px solid #dce1e8",borderRadius:8}}/></label>
            <label style={{fontSize:12,fontWeight:700,color:"#536176"}}>Téléphone<input type="tel" value={restockForm.phone} onChange={e=>setRestockForm({...restockForm,phone:e.target.value})} placeholder="+225..." style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:11,border:"1px solid #dce1e8",borderRadius:8}}/></label>
            {restockFeedback&&<p role="status" style={{margin:0,padding:10,borderRadius:8,background:restockFeedback.includes("enregistr")||restockFeedback.includes("inscrit")?"#edf8f1":"#fff1ef",color:restockFeedback.includes("enregistr")||restockFeedback.includes("inscrit")?"#236b43":"#a13b2b",fontSize:12}}>{restockFeedback}</p>}
            <button type="submit" disabled={restockBusy||(!restockForm.email.trim()&&!restockForm.phone.trim())} style={{minHeight:46,border:0,borderRadius:8,background:"#14294b",color:"#fff",fontWeight:750,cursor:"pointer",opacity:(restockBusy||(!restockForm.email.trim()&&!restockForm.phone.trim()))?0.55:1}}>{restockBusy?"Enregistrement…":"Activer mon alerte"}</button>
          </form>
        </section>
      </div>}
      {sizeGuideOpen && <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setSizeGuideOpen(false);}} style={{position:"fixed",inset:0,zIndex:1700,background:"rgba(12,20,34,.72)",display:"flex",alignItems:"center",justifyContent:"center",padding:16,overflowY:"auto"}}>
        <section role="dialog" aria-modal="true" aria-labelledby="size-guide-title" style={{width:"min(560px,100%)",maxHeight:"90vh",overflowY:"auto",background:"#fff",borderRadius:16,padding:24,color:"#172033"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><small style={{letterSpacing:1.3,color:"#9a753b",fontWeight:800}}>CONSEIL STYLE BY CARO</small><h2 id="size-guide-title" style={{margin:"6px 0 0",color:"#14294b"}}>Bien prendre vos mesures</h2></div><button type="button" onClick={()=>setSizeGuideOpen(false)} aria-label="Fermer le guide" style={{border:0,borderRadius:"50%",width:38,height:38,background:"#f1f3f6",fontSize:22,cursor:"pointer"}}>×</button></div>
          <p style={{fontSize:13,lineHeight:1.6,color:"#667085"}}>Utilisez un mètre ruban souple, sans serrer. Tenez-vous droite et mesurez directement sur le corps, avec des vêtements fins.</p>
          <div style={{display:"grid",gap:12}}>
            <div style={{padding:13,border:"1px solid #e6e9ef",borderRadius:10}}><b style={{color:"#14294b"}}>1. Tour de poitrine</b><p style={{fontSize:12,color:"#667085",lineHeight:1.5,margin:"5px 0 0"}}>Passez le ruban autour de la partie la plus forte de la poitrine, bien horizontalement.</p></div>
            <div style={{padding:13,border:"1px solid #e6e9ef",borderRadius:10}}><b style={{color:"#14294b"}}>2. Tour de taille</b><p style={{fontSize:12,color:"#667085",lineHeight:1.5,margin:"5px 0 0"}}>Mesurez autour de la taille naturelle, au creux du buste, sans rentrer le ventre.</p></div>
            <div style={{padding:13,border:"1px solid #e6e9ef",borderRadius:10}}><b style={{color:"#14294b"}}>3. Tour de hanches</b><p style={{fontSize:12,color:"#667085",lineHeight:1.5,margin:"5px 0 0"}}>Mesurez la partie la plus large des hanches et des fesses, ruban horizontal.</p></div>
          </div>
          <div style={{marginTop:15,padding:14,borderRadius:10,background:"#f7f4ee",border:"1px solid #e8dfcf"}}><b style={{fontSize:13,color:"#14294b"}}>À savoir pour cet article</b><p style={{fontSize:12,lineHeight:1.6,color:"#667085",margin:"6px 0 0"}}>Les tailles peuvent varier selon la coupe et le fabricant. Ce guide explique comment mesurer votre silhouette, mais ne donne pas de taille automatique : aucun tableau de mesures spécifique à cet article n'est actuellement renseigné. Contactez la boutique avec vos mesures pour confirmation avant de commander.</p></div>
          <a href="https://wa.me/2250789469620?text=Bonjour%20Style%20By%20Caro%2C%20je%20souhaite%20confirmer%20la%20taille%20d%E2%80%99un%20article." target="_blank" rel="noreferrer" style={{display:"flex",justifyContent:"center",alignItems:"center",marginTop:16,minHeight:46,borderRadius:9,background:"#14294b",color:"#fff",fontWeight:700,textDecoration:"none"}}>Demander conseil à la boutique</a>
        </section>
      </div>}
      {lastPublicOrder && <div role="presentation" style={{position:"fixed",inset:0,zIndex:1600,background:"rgba(12,20,34,.68)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}><section role="dialog" aria-modal="true" aria-label="Commande enregistrée" style={{width:"min(460px,100%)",background:"#fff",borderRadius:16,padding:24,color:"#172033",boxShadow:"0 20px 60px #0003"}}><div style={{display:"flex",alignItems:"center",gap:10,color:"#237347"}}><CheckCircle2 size={26}/><b>Commande enregistrée</b></div><p style={{fontSize:14,lineHeight:1.55,color:"#536176"}}>Votre demande a bien été transmise à Style By Caro. Conservez ce numéro pour suivre votre commande.</p><div style={{padding:14,borderRadius:10,background:"#f3f6fa",border:"1px solid #e1e7ef"}}><small style={{display:"block",color:"#778397",marginBottom:6}}>NUMÉRO DE COMMANDE</small><strong style={{fontSize:18,color:"#14294b",overflowWrap:"anywhere"}}>{lastPublicOrder.order_number}</strong><div style={{fontSize:12,color:"#68758a",marginTop:8}}>Téléphone : {lastPublicOrder.customer_phone}</div><div style={{fontSize:18,fontWeight:800,color:"#14294b",marginTop:10}}>{money(Number(lastPublicOrder.total)||0)}</div><small style={{display:"block",fontSize:11,color:"#68758a",marginTop:5}}>Montant des articles, hors frais de livraison. Ceux-ci seront confirmés par la boutique.</small></div><p style={{fontSize:12,color:"#7b8797",lineHeight:1.5}}>Aucun paiement n'a été prélevé. La boutique vous contactera pour confirmer la disponibilité et la livraison.</p><a href={"https://wa.me/2250789469620?text="+encodeURIComponent("Bonjour Style By Caro, je viens d’enregistrer la commande "+lastPublicOrder.order_number+" au nom de "+lastPublicOrder.customer_name+". Téléphone : "+lastPublicOrder.customer_phone+". Montant provisoire : "+money(Number(lastPublicOrder.total)||0)+". Merci de me confirmer sa prise en charge.")} target="_blank" rel="noreferrer" style={{display:"flex",justifyContent:"center",alignItems:"center",width:"100%",minHeight:42,boxSizing:"border-box",border:"1px solid #b9dfc8",borderRadius:9,background:"#f0faf3",color:"#216b3b",fontSize:13,fontWeight:700,textDecoration:"none",marginTop:14}}>Confirmer par WhatsApp</a><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(String(lastPublicOrder.order_number||""));notify("Numéro de commande copié.");}catch{notify("Copie automatique indisponible. Numéro : "+String(lastPublicOrder.order_number||""));}}} style={{width:"100%",minHeight:40,marginTop:8,border:"1px solid #dfe4eb",borderRadius:9,background:"#fff",color:"#34445d",fontSize:13,fontWeight:700,cursor:"pointer"}}>Copier le numéro de commande</button><div style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:16}}><button type="button" onClick={()=>{setTrackingForm({order_number:lastPublicOrder.order_number,phone:lastPublicOrder.customer_phone});setTrackingResult(null);setTrackingError("");setPanel("account");setLastPublicOrder(null);}} style={{flex:1,minHeight:44,border:0,borderRadius:9,background:"#14294b",color:"#fff",fontWeight:700,cursor:"pointer"}}>Suivre ma commande</button><button type="button" onClick={()=>setLastPublicOrder(null)} style={{minHeight:44,padding:"0 16px",border:"1px solid #dfe4eb",borderRadius:9,background:"#fff",color:"#536176",cursor:"pointer"}}>Fermer</button></div></section></div>}
      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}

function App() {
  const emailVerificationReturn = window.location.hash.includes("access_token=");
  return (window.location.pathname === "/admin" || window.location.pathname === "/admin/" || emailVerificationReturn) ? <Admin /> : (window.location.pathname === "/live/moderation" || window.location.pathname === "/live/moderation/") ? <LiveModeratorPage /> : (window.location.pathname === "/live" || window.location.pathname === "/live/") ? <LivePage /> : <Shop />;
}

export default App;