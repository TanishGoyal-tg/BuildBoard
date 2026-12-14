import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useDemoData } from '../context/DemoDataContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { getRecommendedProducts } from '../utils/recommendations.js'
import { useIndexedDbMedia } from '../utils/indexedDB.js'
import { useAppDispatch, useAppSelector, selectExploreViewMode, setExploreViewMode } from '../store/index.js'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

/* ------------------------------------------------------------------ */
/*  ProductCard — shared between recommendation and directory grids   */
/* ------------------------------------------------------------------ */
function ProductCard({ product, index, matchInfo, viewMode = 'grid' }) {
  const { url: mediaUrl } = useIndexedDbMedia(product.mediaId, product.image)
  const { getProfile } = useDemoData()
  const displayImage = mediaUrl || product.image
  const hasVideo = Boolean(product.videoMediaId || product.videoUrl)
  const creatorProfile = product?.creatorEmail ? getProfile(product.creatorEmail) : null
  const authorName =
    creatorProfile?.displayName?.trim() ||
    product?.maker ||
    (product?.creatorEmail ? product.creatorEmail.split('@')[0] : 'Independent Builder')

  if (viewMode === 'list') {
    return (
      <motion.article
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-20px' }}
        transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.2) }}
        className="group flex flex-col md:flex-row overflow-hidden rounded-2xl border border-[var(--border-main)] devhunt-card text-[var(--text-main)] shadow-warm-xs transition-all duration-200 hover:border-[#1f3a6b]/80 dark:hover:border-[#dbbf95]/80 hover:shadow-warm-md"
      >
        <Link
          to={`/products/${product.id}`}
          aria-label={`View details for ${product.name}`}
          className="relative block md:w-72 lg:w-80 shrink-0 overflow-hidden border-b md:border-b-0 md:border-r border-[var(--border-main)] bg-[var(--bg-surface-subtle)]"
        >
          {displayImage ? (
            <img
              src={displayImage}
              alt={`${product.name} preview`}
              loading="lazy"
              decoding="async"
              className="h-52 md:h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-52 md:h-full w-full min-h-[180px] flex-col items-center justify-center bg-[var(--bg-surface-subtle)] p-6 text-center">
              <span className="font-display text-4xl font-bold text-[#1f3a6b] dark:text-[#dbbf95]">
                {product.name?.charAt(0)?.toUpperCase() || 'P'}
              </span>
            </div>
          )}
          {product.stage && (
            <span className="absolute top-3 left-3 rounded-full border border-black/10 bg-black/70 backdrop-blur-xs px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-white">
              {product.stage}
            </span>
          )}
          {hasVideo && (
            <span className="absolute bottom-3 left-3 rounded-full border border-black/10 bg-black/75 backdrop-blur-xs px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white flex items-center gap-1">
              ▶ Video
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-6 sm:p-7 justify-between gap-4">
          <div className="space-y-3">
            {/* Top row: Badges & Maker */}
            <div className="flex flex-wrap items-center gap-2">
              {product.enrollmentPaused ? (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Paused
                </span>
              ) : (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Enrollment open
                </span>
              )}

              {product.categories.slice(0, 3).map((category) => (
                <span
                  key={category}
                  className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]"
                >
                  {category}
                </span>
              ))}

              {authorName && (
                <span className="text-xs text-[var(--text-subtle)] ml-auto hidden sm:inline">
                  by <strong className="font-semibold text-[var(--text-main)]">{authorName}</strong>
                </span>
              )}
            </div>

            {/* Title & Tagline */}
            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-[var(--text-main)]">
                <Link
                  to={`/products/${product.id}`}
                  className="hover:text-[#1f3a6b] dark:hover:text-[#dbbf95] transition-colors"
                >
                  {product.name}
                </Link>
              </h3>
              <p className="mt-1 text-sm sm:text-base leading-relaxed text-[var(--text-muted)] line-clamp-2">
                {product.tagline}
              </p>
            </div>

            {/* Audience Highlight: Who it's for */}
            <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-3.5 py-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1f3a6b] dark:text-[#dbbf95]">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Target Audience</span>
              </div>
              <p className="mt-0.5 text-sm font-medium text-[var(--text-main)] leading-relaxed line-clamp-2">
                {product.audience}
              </p>
            </div>

            {/* Target roles & Tech tags */}
            {(product.targetRoles?.length > 0 || product.targetTechnologies?.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                {product.targetRoles?.slice(0, 2).map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]"
                  >
                    <span className="text-[#1f3a6b] dark:text-[#dbbf95] font-bold font-mono">Role:</span> {role}
                  </span>
                ))}
                {product.targetTechnologies?.slice(0, 2).map((tech) => (
                  <span
                    key={tech}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-subtle)]"
                  >
                    <span className="text-[#1f3a6b] dark:text-[#dbbf95] font-bold font-mono">Stack:</span> {tech}
                  </span>
                ))}
              </div>
            )}

            {/* Match info if recommendation */}
            {matchInfo && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2">
                <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                  <span className="text-emerald-800 dark:text-emerald-300 font-mono uppercase tracking-wider text-xs">
                    Profile Match: {matchInfo.score}/{matchInfo.maxScore}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                  {matchInfo.reasons.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1">
                      ✓ {r}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Row */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-main)]">
            <span className="font-mono text-xs text-[var(--text-subtle)]">
              {product.whatToTry?.length ? `${product.whatToTry.length} test tasks requested` : 'Structured feedback ready'}
            </span>
            <Link
              to={`/products/${product.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#1f3a6b] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#182f56] dark:bg-[#f4ede2] dark:text-[#15203a] dark:hover:bg-white"
            >
              <span>View prototype</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </motion.article>
    )
  }

  // Grid view card
  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.06, 0.3) }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border-main)] devhunt-card text-[var(--text-main)] shadow-warm-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#1f3a6b]/80 dark:hover:border-[#dbbf95]/80 hover:shadow-warm-md"
    >
      <Link
        to={`/products/${product.id}`}
        aria-label={`View details for ${product.name}`}
        className="relative block overflow-hidden border-b border-[var(--border-main)] bg-[var(--bg-surface-subtle)]"
      >
        {displayImage ? (
          <img
            src={displayImage}
            alt={`${product.name} preview`}
            loading="lazy"
            decoding="async"
            className="h-52 w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-52 w-full flex-col items-center justify-center bg-[var(--bg-surface-subtle)] p-6 text-center">
            <span className="font-display text-4xl font-bold text-[#1f3a6b] dark:text-[#dbbf95]">
              {product.name?.charAt(0)?.toUpperCase() || 'P'}
            </span>
          </div>
        )}
        {product.stage && (
          <span className="absolute top-3 left-3 rounded-full border border-black/10 bg-black/70 backdrop-blur-xs px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-white">
            {product.stage}
          </span>
        )}
        {hasVideo && (
          <span className="absolute bottom-3 left-3 rounded-full border border-black/10 bg-black/75 backdrop-blur-xs px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white flex items-center gap-1">
            ▶ Video
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-6 sm:p-7 justify-between">
        <div>
          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {product.enrollmentPaused ? (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Paused
              </span>
            ) : (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Open
              </span>
            )}
            {product.categories.slice(0, 2).map((category) => (
              <span
                key={category}
                className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]"
              >
                {category}
              </span>
            ))}
            {authorName && (
              <span className="ml-auto text-xs text-[var(--text-subtle)] truncate max-w-[120px]">
                by {authorName}
              </span>
            )}
          </div>

          <h3 className="mt-3.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-main)] break-words">
            <Link
              to={`/products/${product.id}`}
              className="hover:text-[#1f3a6b] dark:hover:text-[#dbbf95] transition-colors"
            >
              {product.name}
            </Link>
          </h3>

          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)] break-words line-clamp-2">
            {product.tagline}
          </p>

          {/* Highlighted Who it's for Audience Box */}
          <div className="mt-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-3.5 py-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1f3a6b] dark:text-[#dbbf95]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Target Audience</span>
            </div>
            <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-main)] line-clamp-2">
              {product.audience}
            </p>
          </div>

          {/* Target Roles & Tech Tags */}
          {(product.targetRoles?.length > 0 || product.targetTechnologies?.length > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1 text-xs">
              {product.targetRoles?.slice(0, 1).map((role) => (
                <span
                  key={role}
                  className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]"
                >
                  <span className="font-mono text-[#1f3a6b] dark:text-[#dbbf95] font-semibold">Role:</span> {role}
                </span>
              ))}
              {product.targetTechnologies?.slice(0, 1).map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-subtle)]"
                >
                  <span className="font-mono text-[#1f3a6b] dark:text-[#dbbf95] font-semibold">Stack:</span> {tech}
                </span>
              ))}
            </div>
          )}

          {/* Match score bar (recommendation cards only) */}
          {matchInfo && (
            <div className="mt-3.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1f3a6b] dark:text-[#dbbf95]">
                  Profile match
                </p>
                <span className="font-mono text-xs font-bold tabular-nums text-[var(--text-main)]">
                  {matchInfo.score}/{matchInfo.maxScore}
                </span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-label={`Match strength: ${matchInfo.score} of ${matchInfo.maxScore} criteria`}>
                {Array.from({ length: matchInfo.maxScore }, (_, i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i < matchInfo.score
                        ? 'bg-[#1f3a6b] dark:bg-[#dbbf95]'
                        : 'bg-[var(--border-main)]'
                    }`}
                  />
                ))}
              </div>
              <ul className="mt-2 space-y-1 text-xs font-medium text-[var(--text-main)]">
                {matchInfo.reasons.slice(0, 2).map((reason) => (
                  <li key={reason} className="flex items-start gap-1.5">
                    <svg className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span className="truncate">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[var(--border-main)]">
          <Link
            to={`/products/${product.id}`}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1f3a6b] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#182f56] dark:bg-[#f4ede2] dark:text-[#15203a] dark:hover:bg-white"
          >
            <span>View prototype</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </motion.article>
  )
}

/* ------------------------------------------------------------------ */
/*  ExplorePage                                                        */
/* ------------------------------------------------------------------ */
export default function ExplorePage() {
  useDocumentTitle('Explore Early Products | BuildBoard')
  const { products, getProfile } = useDemoData()
  const { user } = useAuth()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchInputRef = useRef(null)

  // Sync state with URL query params
  const search = searchParams.get('q') || ''
  const activeCategory = searchParams.get('cat') || 'All products'
  const sortBy = searchParams.get('sort') || 'newest'

  const setSearch = useCallback(
    (value) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set('q', value)
        else next.delete('q')
        return next
      }, { replace: true })
    },
    [setSearchParams],
  )

  const setActiveCategory = useCallback(
    (cat) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (cat && cat !== 'All products') next.set('cat', cat)
        else next.delete('cat')
        return next
      }, { replace: true })
    },
    [setSearchParams],
  )

  const setSortBy = useCallback(
    (value) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (value && value !== 'newest') next.set('sort', value)
        else next.delete('sort')
        return next
      }, { replace: true })
    },
    [setSearchParams],
  )

  // View mode toggle managed via Redux Toolkit ('grid' | 'list')
  const dispatch = useAppDispatch()
  const viewMode = useAppSelector(selectExploreViewMode)
  const setViewMode = useCallback(
    (mode) => {
      dispatch(setExploreViewMode(mode))
    },
    [dispatch],
  )

  // Keyboard shortcut: press "/" to focus search
  const [searchFocused, setSearchFocused] = useState(false)

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName?.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return
        if (document.activeElement?.isContentEditable) return
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Derive hint visibility from current state (no effect needed)
  const showSlashHint = !search && !searchFocused

  // Retrieve current user's saved profile if signed in
  const userProfile = useMemo(() => {
    return user ? getProfile(user.email) : null
  }, [user, getProfile])

  const hasProfileDetails = useMemo(() => {
    if (!userProfile) return false
    const hasCategoryOrTech =
      (userProfile.interests && userProfile.interests.length > 0) ||
      (userProfile.roles && userProfile.roles.length > 0) ||
      (userProfile.industries && userProfile.industries.length > 0) ||
      (userProfile.technologies && userProfile.technologies.length > 0)
    const hasExplicitExperienceMatchable =
      Boolean(userProfile.experienceLevel) &&
      products.some((p) => p && (p.targetExperience || p.targetExperienceLevels))
    return hasCategoryOrTech || hasExplicitExperienceMatchable
  }, [userProfile, products])

  // Deterministic profile-based recommendations (transparent, no AI inference)
  const recommendedMatches = useMemo(() => {
    if (!user || !hasProfileDetails) return []
    return getRecommendedProducts(products, userProfile)
  }, [user, hasProfileDetails, userProfile, products])

  // Max possible score for the score bar denominator
  const maxMatchScore = useMemo(() => {
    if (recommendedMatches.length === 0) return 1
    // Count total matchable dimensions the user has filled in
    let dims = 0
    if (userProfile?.interests?.length) dims++
    if (userProfile?.roles?.length) dims++
    if (userProfile?.industries?.length) dims++
    if (userProfile?.technologies?.length) dims++
    if (userProfile?.experienceLevel) dims++
    return Math.max(dims, Math.max(...recommendedMatches.map((m) => m.score), 1))
  }, [recommendedMatches, userProfile])

  // Categories with counts
  const categoriesWithCounts = useMemo(() => {
    const countMap = {}
    for (const product of products) {
      for (const cat of product.categories) {
        countMap[cat] = (countMap[cat] || 0) + 1
      }
    }
    const cats = [
      { name: 'All products', count: products.length },
      ...Object.keys(countMap)
        .sort()
        .map((name) => ({ name, count: countMap[name] })),
    ]
    return cats
  }, [products])

  // Category carousel scroll handling
  const categoryScrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = useCallback(() => {
    const el = categoryScrollRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    setCanScrollLeft(scrollLeft > 4)
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 4)
  }, [])

  useEffect(() => {
    checkScroll()
    const el = categoryScrollRef.current
    if (!el) return
    el.addEventListener('scroll', checkScroll, { passive: true })
    window.addEventListener('resize', checkScroll)
    return () => {
      el.removeEventListener('scroll', checkScroll)
      window.removeEventListener('resize', checkScroll)
    }
  }, [checkScroll, categoriesWithCounts])

  const scrollCategories = (direction) => {
    const el = categoryScrollRef.current
    if (!el) return
    const distance = 260
    el.scrollBy({ left: direction === 'left' ? -distance : distance, behavior: 'smooth' })
  }

  // Custom sleek sort dropdown state
  const [isSortOpen, setIsSortOpen] = useState(false)
  const sortRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(e) {
      if (sortRef.current && !sortRef.current.contains(e.target)) {
        setIsSortOpen(false)
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setIsSortOpen(false)
    }
    if (isSortOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
      return () => {
        document.removeEventListener('mousedown', handleClickOutside)
        document.removeEventListener('keydown', handleKeyDown)
      }
    }
  }, [isSortOpen])

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()

    const list = products.filter((product) => {
      const matchesCategory =
        activeCategory === 'All products' ||
        product.categories.includes(activeCategory)

      const searchableText = [
        product.name,
        product.tagline,
        product.description,
        product.audience,
        ...product.categories,
      ]
        .join(' ')
        .toLowerCase()

      return matchesCategory && searchableText.includes(query)
    })

    return list.sort((a, b) => {
      if (sortBy === 'newest') {
        const dateA = a.updatedAt || a.createdAt || 0
        const dateB = b.updatedAt || b.createdAt || 0
        return new Date(dateB) - new Date(dateA)
      } else if (sortBy === 'name') {
        return a.name.localeCompare(b.name)
      }
      return 0
    })
  }, [products, search, activeCategory, sortBy])

  return (
    <MotionConfig reducedMotion="user">
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] transition-colors focus:outline-none"
      >
        <Navbar />

        {/* Ambient Washes Header Banner */}
        <section className="relative overflow-hidden border-b border-[var(--border-main)] bg-[var(--bg-page)]">
          <div className="absolute inset-0 bg-hero-washes" aria-hidden="true" />

          <div className="relative mx-auto max-w-7xl px-5 pt-12 pb-14 sm:px-8 lg:pt-16 lg:pb-18">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs uppercase tracking-[0.14em] text-[var(--text-muted)] mb-4 shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1f3a6b] dark:bg-[#dbbf95]" />
                PROTOTYPES DIRECTORY · DIRECT TESTING
              </span>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-[var(--text-main)]">
                Explore builds.
                <span className="block text-[#1f3a6b] dark:text-[#dbbf95]">
                  Smart directory.
                </span>
              </h1>
              <p className="mt-4 text-base sm:text-lg leading-relaxed text-[var(--text-muted)] max-w-2xl">
                Explore working software prototypes from independent makers, designers, and students. Try something useful today, then give the builder honest, actionable notes.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/products/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1f3a6b] px-6 py-3.5 text-sm font-semibold text-white shadow-warm-sm transition hover:bg-[#182f56] hover:-translate-y-0.5 active:translate-y-0 dark:bg-[#dbbf95] dark:text-[#15203a] dark:hover:bg-[#ecdcc2]"
                >
                  <span>+ Submit a Prototype</span>
                  <span aria-hidden="true">→</span>
                </Link>
                {user ? (
                  <Link
                    to="/profile/setup"
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-5 py-3.5 text-sm font-semibold text-[var(--text-main)] shadow-2xs transition hover:bg-[var(--bg-surface-subtle)] hover:border-[#1f3a6b] hover:text-[#1f3a6b] dark:hover:border-[#dbbf95] dark:hover:text-[#dbbf95]"
                  >
                    <span>My Preferences</span>
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-12">
          {/* ── Recommendations Section / Fallback States ── */}
          {user && hasProfileDetails && recommendedMatches.length > 0 ? (
            <section aria-labelledby="recommended-heading" className="mt-8">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4 }}
                className="flex flex-col justify-between gap-4 border-b border-[var(--border-main)] pb-6 sm:flex-row sm:items-end"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1f3a6b]/15 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1f3a6b] dark:text-[#dbbf95] border border-[#1f3a6b]/30 dark:border-[#dbbf95]/30">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#1f3a6b] dark:bg-[#dbbf95]" />
                      Curated For You
                    </span>
                  </div>
                  <h2
                    id="recommended-heading"
                    className="mt-3 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-main)]"
                  >
                    Matched to your <span className="font-normal text-[#1f3a6b] dark:text-[#dbbf95]">profile</span>
                  </h2>
                  <p className="mt-2 text-base text-[var(--text-muted)]">
                    Prototypes explicitly seeking testers in your saved industries, roles, technologies, or product interests.
                  </p>
                </div>

                <Link
                  to="/profile/setup"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#1f3a6b] dark:text-[#dbbf95] hover:underline underline-offset-4"
                >
                  <span>Edit preferences</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </motion.div>

              <div className="mt-8 grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
                {recommendedMatches.map(({ product, score, reasons }, index) => (
                  <ProductCard
                    key={`rec-${product.id}`}
                    product={product}
                    index={index}
                    matchInfo={{ score, maxScore: maxMatchScore, reasons }}
                  />
                ))}
              </div>
            </section>
          ) : !user ? (
            /* Fallback when signed out */
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="mt-8 rounded-2xl border border-[var(--border-main)] devhunt-card p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1f3a6b] dark:text-[#dbbf95]">
                    Personalized Testing Matches
                  </span>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
                    Want prototypes matched to your background?
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">
                    Sign in and fill in your preferred roles, industries, and technologies to see early products matched transparently to your interests.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/sign-in"
                    state={{ from: location }}
                    className="rounded-full bg-[#1f3a6b] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#182f56] dark:bg-[#f4ede2] dark:text-[#15203a] dark:hover:bg-white"
                  >
                    Sign in for matches
                  </Link>
                  <Link
                    to="/sign-up"
                    className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--text-main)] shadow-xs transition hover:bg-[var(--bg-surface-subtle)]"
                  >
                    Create free account
                  </Link>
                </div>
              </div>
            </motion.section>
          ) : !hasProfileDetails ? (
            /* Fallback when signed in without profile */
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="mt-8 rounded-2xl border border-[var(--border-main)] devhunt-card p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1f3a6b] dark:text-[#dbbf95]">
                    Profile Preferences
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
                    Tell us what kind of software you like to test
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">
                    Set up your tester profile to receive deterministic product matches aligned with your favorite software tools, design stack, or engineering domains.
                  </p>
                </div>
                <Link
                  to="/profile/setup"
                  className="rounded-full bg-[#1f3a6b] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#182f56] dark:bg-[#f4ede2] dark:text-[#15203a] dark:hover:bg-white whitespace-nowrap"
                >
                  Set up your profile &rarr;
                </Link>
              </div>
            </motion.section>
          ) : (
            /* Fallback when signed in with profile, but no products currently match */
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="mt-8 rounded-2xl border border-[var(--border-main)] devhunt-card p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1f3a6b] dark:text-[#dbbf95]">
                    Match Overview
                  </span>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
                    No direct matches right now
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">
                    None of the active listings specifically overlap with your saved preferences yet. All listings are available in the open directory below, or you can expand your profile criteria anytime.
                  </p>
                </div>
                <Link
                  to="/profile/setup"
                  className="rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--text-main)] shadow-xs transition hover:bg-[var(--bg-surface-subtle)] whitespace-nowrap"
                >
                  Update profile preferences &rarr;
                </Link>
              </div>
            </motion.section>
          )}

          {/* ── General Product Shelf ── */}
          <section className="mt-16" aria-labelledby="discover-heading">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="flex flex-col gap-6 pb-6 border-b border-[var(--border-main)]"
            >
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1f3a6b] dark:text-[#dbbf95]">
                    Directory
                  </span>
                  <h2
                    id="discover-heading"
                    className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-main)]"
                  >
                    Discover prototypes
                  </h2>
                </div>

                {/* Search input with keyboard hint */}
                <div className="relative w-full md:max-w-md">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[var(--text-subtle)]">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    placeholder="Search prototypes, tech stacks, or audiences..."
                    className="w-full rounded-full border border-[var(--border-main)] bg-[var(--bg-page)] pl-11 pr-16 py-3 text-sm sm:text-base text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-subtle)] focus:border-[#1f3a6b] focus:ring-2 focus:ring-[#1f3a6b]/20 dark:focus:border-[#dbbf95] dark:focus:ring-[#dbbf95]/20 shadow-2xs"
                  />
                  {/* Keyboard hint or clear button */}
                  <div className="absolute inset-y-0 right-0 flex items-center pr-4">
                    {search ? (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        aria-label="Clear search"
                        className="flex items-center text-sm text-[var(--text-subtle)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    ) : showSlashHint ? (
                      <kbd className="hidden sm:inline-flex items-center rounded-md border border-[var(--border-main)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-subtle)]">
                        /
                      </kbd>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Category pills & controls bar */}
              <div className="flex flex-col gap-4 pt-4 border-t border-[var(--border-main)]">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                  {/* Category Pills Carousel with subtle scroll buttons and edge fades */}
                  <div className="relative min-w-0 flex-1 flex items-center group/carousel">
                    {/* Left scroll chevron */}
                    {canScrollLeft && (
                      <button
                        type="button"
                        onClick={() => scrollCategories('left')}
                        aria-label="Scroll categories left"
                        className="absolute left-0 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] shadow-warm-xs hover:border-[#1f3a6b] hover:text-[#1f3a6b] dark:hover:border-[#dbbf95] dark:hover:text-[#dbbf95] transition cursor-pointer -ml-2"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="15 18 9 12 15 6" />
                        </svg>
                      </button>
                    )}

                    {/* Gradient edge masks to indicate scrollable content */}
                    {canScrollLeft && (
                      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[var(--bg-page)] to-transparent z-10" />
                    )}
                    {canScrollRight && (
                      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-page)] to-transparent z-10" />
                    )}

                    {/* Category pills track (with no-scrollbar) */}
                    <div
                      ref={categoryScrollRef}
                      className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-1 px-0.5 max-w-full"
                      aria-label="Filter products by category"
                    >
                      {categoriesWithCounts.map(({ name: category, count }) => {
                        const isActive = activeCategory === category

                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() => setActiveCategory(category)}
                            aria-pressed={isActive}
                            className={`relative shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer select-none ${
                              isActive
                                ? 'text-white dark:text-[#15203a]'
                                : 'border border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[#1f3a6b]/60 dark:hover:border-[#dbbf95]/60 shadow-2xs'
                            }`}
                          >
                            {/* Sliding background indicator */}
                            {isActive && (
                              <motion.span
                                layoutId="explore-category-pill"
                                className="absolute inset-0 rounded-full bg-[#1f3a6b] dark:bg-[#f4ede2] shadow-xs border border-black/10 dark:border-white/10"
                                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                              />
                            )}
                            <span className="relative z-10">{category}</span>
                            <span
                              className={`relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold tabular-nums ${
                                isActive
                                  ? 'bg-white/20 dark:bg-black/15 text-white dark:text-[#15203a]'
                                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-subtle)]'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Right scroll chevron */}
                    {canScrollRight && (
                      <button
                        type="button"
                        onClick={() => scrollCategories('right')}
                        aria-label="Scroll categories right"
                        className="absolute right-0 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] shadow-warm-xs hover:border-[#1f3a6b] hover:text-[#1f3a6b] dark:hover:border-[#dbbf95] dark:hover:text-[#dbbf95] transition cursor-pointer -mr-2"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {/* Right Controls: View mode switcher + Custom Studio Sort dropdown */}
                  <div className="flex items-center gap-2.5 shrink-0 self-end lg:self-center">
                    {/* Grid / List view toggle */}
                    <div
                      className="flex items-center rounded-full border border-[var(--border-main)] bg-[var(--bg-surface)] p-1 shadow-2xs text-[var(--text-muted)]"
                      role="group"
                      aria-label="View layout"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('grid')}
                        aria-label="Grid layout"
                        aria-pressed={viewMode === 'grid'}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          viewMode === 'grid'
                            ? 'bg-[#1f3a6b] text-white shadow-xs dark:bg-[#f4ede2] dark:text-[#15203a]'
                            : 'hover:text-[var(--text-main)]'
                        }`}
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="3" width="7" height="7" rx="1" />
                          <rect x="14" y="3" width="7" height="7" rx="1" />
                          <rect x="14" y="14" width="7" height="7" rx="1" />
                          <rect x="3" y="14" width="7" height="7" rx="1" />
                        </svg>
                        <span>Grid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-label="List layout"
                        aria-pressed={viewMode === 'list'}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          viewMode === 'list'
                            ? 'bg-[#1f3a6b] text-white shadow-xs dark:bg-[#f4ede2] dark:text-[#15203a]'
                            : 'hover:text-[var(--text-main)]'
                        }`}
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="9" y1="6" x2="21" y2="6" />
                          <line x1="9" y1="12" x2="21" y2="12" />
                          <line x1="9" y1="18" x2="21" y2="18" />
                          <line x1="4" y1="6" x2="4.01" y2="6" strokeWidth="3" />
                          <line x1="4" y1="12" x2="4.01" y2="12" strokeWidth="3" />
                          <line x1="4" y1="18" x2="4.01" y2="18" strokeWidth="3" />
                        </svg>
                        <span>List</span>
                      </button>
                    </div>

                    {/* Custom Studio Sort Dropdown */}
                    <div className="relative" ref={sortRef}>
                      <button
                        type="button"
                        onClick={() => setIsSortOpen((prev) => !prev)}
                        aria-haspopup="true"
                        aria-expanded={isSortOpen}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all shadow-2xs cursor-pointer ${
                          isSortOpen || sortBy !== 'newest'
                            ? 'border-[#1f3a6b] bg-[#1f3a6b]/10 text-[#1f3a6b] dark:border-[#dbbf95] dark:bg-[#dbbf95]/10 dark:text-[#dbbf95]'
                            : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[#1f3a6b] hover:text-[#1f3a6b] dark:hover:border-[#dbbf95] dark:hover:text-[#dbbf95]'
                        }`}
                      >
                        <svg className="w-3.5 h-3.5 text-current shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m3 16 4 4 4-4" />
                          <path d="M7 20V4" />
                          <path d="m21 8-4-4-4 4" />
                          <path d="M17 4v16" />
                        </svg>
                        <span>
                          {sortBy === 'name' ? 'Alphabetical' : 'Newest first'}
                        </span>
                        <svg
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${isSortOpen ? 'rotate-180' : ''}`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>

                      {isSortOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-full mt-2 w-44 origin-top-right rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-main)] shadow-warm-lg focus:outline-none z-30 devhunt-card"
                        >
                          <div className="px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-subtle)] border-b border-[var(--border-main)]/60 mb-1">
                            Sort by
                          </div>
                          {[
                            { id: 'newest', label: 'Newest first' },
                            { id: 'name', label: 'Alphabetical' },
                          ].map((opt) => {
                            const isSelected = sortBy === opt.id
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setSortBy(opt.id)
                                  setIsSortOpen(false)
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                                  isSelected
                                    ? 'bg-[#1f3a6b]/15 text-[#1f3a6b] dark:bg-[#dbbf95]/15 dark:text-[#dbbf95]'
                                    : 'text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
                                }`}
                              >
                                <span>{opt.label}</span>
                                {isSelected && (
                                  <svg className="w-3.5 h-3.5 text-[#1f3a6b] dark:text-[#dbbf95] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            <AnimatePresence mode="wait">
              {filteredProducts.length > 0 ? (
                <motion.div
                  key={`${viewMode}-${activeCategory}-${search}-${sortBy}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={
                    viewMode === 'list'
                      ? 'mt-8 flex flex-col gap-6'
                      : 'mt-10 grid gap-8 sm:grid-cols-2 xl:grid-cols-3'
                  }
                >
                  {filteredProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      index={index}
                      viewMode={viewMode}
                    />
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key="empty-state"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="mt-10 rounded-2xl border border-dashed border-[var(--border-main)] bg-[var(--bg-surface)] px-8 py-16 text-center text-[var(--text-main)]"
                >
                  <h3 className="font-display text-2xl font-bold">No matching prototypes found</h3>
                  <p className="mt-2 text-base text-[var(--text-muted)]">
                    Try clearing your search query or selecting a different category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setActiveCategory('All products')
                    }}
                    className="mt-6 rounded-full bg-[#1f3a6b] px-6 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer hover:bg-[#182f56] dark:bg-[#f4ede2] dark:text-[#15203a] dark:hover:bg-white"
                  >
                    Reset catalog filters
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <Footer />
        </div>
      </main>
    </MotionConfig>
  )
}