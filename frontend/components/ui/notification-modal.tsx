"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Bell,
  Check,
  X,
  Clock,
  User,
  Calendar,
  DollarSign,
  AlertCircle,
  CheckCircle,
  Info,
  AlertTriangle,
} from "lucide-react"
import { cn } from "@/lib/utils"

export interface Notification {
  id: string
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  timestamp: string
  isRead: boolean
  category: 'attendance' | 'leave' | 'payroll' | 'system' | 'general'
  actionUrl?: string
}

interface NotificationModalProps {
  notifications: Notification[]
  onMarkAsRead: (id: string) => void
  onMarkAllAsRead: () => void
  onDelete: (id: string) => void
  unreadCount: number
}

const mockNotifications: Notification[] = [
  {
    id: '1',
    title: 'Leave Request Approved',
    message: 'Your leave request for Dec 25-27 has been approved by your manager.',
    type: 'success',
    timestamp: '2 hours ago',
    isRead: false,
    category: 'leave',
    actionUrl: '/leave/requests'
  },
  {
    id: '2',
    title: 'Payroll Processed',
    message: 'Your December payroll has been processed and will be deposited within 2 business days.',
    type: 'info',
    timestamp: '4 hours ago',
    isRead: false,
    category: 'payroll',
    actionUrl: '/payroll'
  },
  {
    id: '3',
    title: 'Attendance Reminder',
    message: 'You have not checked in today. Please check in if you are working.',
    type: 'warning',
    timestamp: '6 hours ago',
    isRead: true,
    category: 'attendance',
    actionUrl: '/attendance/check-in'
  },
  {
    id: '4',
    title: 'System Maintenance',
    message: 'Scheduled maintenance will occur tonight from 11 PM to 1 AM. Some features may be unavailable.',
    type: 'info',
    timestamp: '1 day ago',
    isRead: true,
    category: 'system'
  },
  {
    id: '5',
    title: 'Performance Review Due',
    message: 'Your quarterly performance review is due next week. Please complete it by Friday.',
    type: 'warning',
    timestamp: '2 days ago',
    isRead: true,
    category: 'general',
    actionUrl: '/reviews'
  },
  {
    id: '6',
    title: 'New Project Assignment',
    message: 'You have been assigned to the new client project "E-commerce Platform". Please review the project details and timeline.',
    type: 'info',
    timestamp: '3 days ago',
    isRead: false,
    category: 'general',
    actionUrl: '/projects'
  },
  {
    id: '7',
    title: 'Team Meeting Reminder',
    message: 'Weekly team standup meeting is scheduled for tomorrow at 10:00 AM. Please prepare your updates.',
    type: 'info',
    timestamp: '4 days ago',
    isRead: true,
    category: 'general'
  },
  {
    id: '8',
    title: 'Payroll Processing Complete',
    message: 'Your salary for this month has been processed and will be deposited to your account within 2 business days.',
    type: 'success',
    timestamp: '5 days ago',
    isRead: true,
    category: 'payroll'
  },
  {
    id: '9',
    title: 'Training Session Available',
    message: 'A new training session on "Advanced React Patterns" is now available. Enroll to enhance your skills.',
    type: 'info',
    timestamp: '1 week ago',
    isRead: false,
    category: 'general',
    actionUrl: '/training'
  },
  {
    id: '10',
    title: 'Office Equipment Update',
    message: 'New ergonomic chairs have been installed in the office. Please test your new workstation setup.',
    type: 'info',
    timestamp: '1 week ago',
    isRead: true,
    category: 'system'
  }
]

export function NotificationModal({ 
  notifications = mockNotifications, 
  onMarkAsRead, 
  onMarkAllAsRead, 
  onDelete,
  unreadCount 
}: NotificationModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isScrollable, setIsScrollable] = useState(false)
  const [showScrollIndicator, setShowScrollIndicator] = useState(false)
  const [scrollPosition, setScrollPosition] = useState(0)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Scroll to top function
  const scrollToTop = () => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    }
  }

  // Ensure scrolling works on all devices with proper logic
  useEffect(() => {
    if (isOpen && scrollAreaRef.current) {
      // Reset states when modal opens
      setIsScrollable(false)
      setShowScrollIndicator(false)
      setScrollPosition(0)
      const scrollArea = scrollAreaRef.current
      
      // Force scrollbar to be visible and functional
      scrollArea.style.overflowY = 'scroll'
      scrollArea.style.overflowX = 'hidden'
      ;(scrollArea.style as any).webkitOverflowScrolling = 'touch'
      scrollArea.style.scrollBehavior = 'smooth'
      scrollArea.style.scrollbarWidth = 'thin'
      scrollArea.style.scrollbarColor = '#10b981 #f3f4f6'
      
      // Ensure the scroll area is properly configured
      scrollArea.style.height = '250px'
      scrollArea.style.maxHeight = '250px'
      scrollArea.style.minHeight = '200px'
      
      // Force the scroll area to be scrollable
      scrollArea.style.position = 'relative'
      scrollArea.style.zIndex = '1'
      
      // Ensure the scroll area has proper dimensions
      const ensureScrollable = () => {
        const container = scrollArea.parentElement
        if (container) {
          const containerHeight = container.clientHeight
          const contentHeight = scrollArea.scrollHeight
          
          // Check if content is scrollable
          const needsScroll = contentHeight > containerHeight
          setIsScrollable(needsScroll)
          
          // If content is taller than container, ensure scrolling is enabled
          if (needsScroll) {
            scrollArea.style.overflowY = 'scroll'
            scrollArea.style.maxHeight = `${containerHeight}px`
            // Only show indicator if not at bottom
            const isAtBottom = scrollArea.scrollTop + scrollArea.clientHeight >= scrollArea.scrollHeight - 5
            setShowScrollIndicator(!isAtBottom)
          } else {
            scrollArea.style.overflowY = 'auto'
            setShowScrollIndicator(false)
          }
        }
      }
      
      // Initial setup
      ensureScrollable()
      
      // Set initial scroll indicator state
      const checkInitialScroll = () => {
        const scrollHeight = scrollArea.scrollHeight
        const clientHeight = scrollArea.clientHeight
        const offsetHeight = scrollArea.offsetHeight
        
        
        if (scrollHeight > clientHeight) {
          setIsScrollable(true)
          setShowScrollIndicator(true)
        } else {
          setIsScrollable(false)
          setShowScrollIndicator(false)
        }
      }
      
      // Check immediately and after a short delay
      checkInitialScroll()
      setTimeout(checkInitialScroll, 100)
      setTimeout(checkInitialScroll, 300)
      
      
      // Use MutationObserver to watch for content changes
      const observer = new MutationObserver(() => {
        setTimeout(checkInitialScroll, 50)
      })
      
      observer.observe(scrollArea, {
        childList: true,
        subtree: true,
        attributes: true
      })
      
      // Re-check on window resize
      const handleResize = () => {
        setTimeout(ensureScrollable, 100)
      }
      
      // Add scroll event listener for debugging and optimization
      const handleScroll = () => {
        const scrollTop = scrollArea.scrollTop
        const scrollHeight = scrollArea.scrollHeight
        const clientHeight = scrollArea.clientHeight
        
        
        // Update scroll position
        setScrollPosition(scrollTop)
        
        // Ensure scrollbar remains visible when scrolling
        if (scrollHeight > clientHeight) {
          scrollArea.style.overflowY = 'scroll'
          setIsScrollable(true)
          
          // Show scroll indicator when not at bottom
          const isAtBottom = scrollTop + clientHeight >= scrollHeight - 5
          setShowScrollIndicator(!isAtBottom)
        } else {
          setIsScrollable(false)
          setShowScrollIndicator(false)
        }
      }
      
      
      // Add event listeners
      scrollArea.addEventListener('scroll', handleScroll)
      window.addEventListener('resize', handleResize)
      
      // Cleanup
      return () => {
        scrollArea.removeEventListener('scroll', handleScroll)
        window.removeEventListener('resize', handleResize)
        observer.disconnect()
      }
    }
  }, [isOpen, notifications.length])

  const getNotificationIcon = (type: Notification['type'], category: Notification['category']) => {
    if (category === 'attendance') return <Clock className="h-4 w-4" />
    if (category === 'leave') return <Calendar className="h-4 w-4" />
    if (category === 'payroll') return <DollarSign className="h-4 w-4" />
    if (category === 'system') return <AlertCircle className="h-4 w-4" />
    
    switch (type) {
      case 'success': return <CheckCircle className="h-4 w-4" />
      case 'warning': return <AlertTriangle className="h-4 w-4" />
      case 'error': return <AlertCircle className="h-4 w-4" />
      default: return <Info className="h-4 w-4" />
    }
  }

  const getNotificationColor = (type: Notification['type']) => {
    switch (type) {
      case 'success': return 'text-green-600'
      case 'warning': return 'text-yellow-600'
      case 'error': return 'text-red-600'
      default: return 'text-blue-600'
    }
  }

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      onMarkAsRead(notification.id)
    }
    if (notification.actionUrl) {
      // Navigate to the action URL
      window.location.href = notification.actionUrl
    }
    setIsOpen(false)
  }

  const unreadNotifications = notifications.filter(n => !n.isRead)

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="relative hover:bg-emerald-50 hover:text-emerald-600 transition-all duration-200 group"
        >
          <Bell className="h-5 w-5 group-hover:scale-110 transition-transform duration-200" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs bg-emerald-500 text-white animate-pulse">
              {unreadCount}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[98vw] max-w-md max-h-[60vh] flex flex-col p-0 mx-1 sm:mx-4 sm:max-w-md">
        <DialogHeader className="flex-shrink-0 p-3 sm:p-6 pb-2 sm:pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1 sm:space-x-2 min-w-0">
              <Bell className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
              <DialogTitle className="text-sm sm:text-base truncate">Notifications</DialogTitle>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 text-xs flex-shrink-0">
                  {unreadCount} new
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onMarkAllAsRead}
                className="text-xs text-muted-foreground hover:text-foreground flex-shrink-0 ml-2"
              >
                Mark all as read
              </Button>
            )}
          </div>
          <DialogDescription className="mt-1 sm:mt-2 text-xs sm:text-sm">
            Stay updated with your latest activities and important updates.
          </DialogDescription>
        </DialogHeader>
        
        <Separator className="flex-shrink-0" />
        
        <div className="flex-1 min-h-0 px-3 sm:px-6 pb-3 sm:pb-6">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 sm:py-12 text-center">
              <Bell className="h-8 w-8 sm:h-12 sm:w-12 text-muted-foreground/50 mb-3 sm:mb-4" />
              <p className="text-xs sm:text-sm text-muted-foreground">No notifications yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                You'll see important updates here
              </p>
            </div>
          ) : (
            <div className="relative h-full max-h-[40vh]">
              <div 
                ref={scrollAreaRef} 
                className="h-full max-h-[250px] min-h-[200px] overflow-y-scroll notification-scroll-area" 
                style={{ 
                  height: '250px', 
                  maxHeight: '250px',
                  overflowY: 'scroll',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'thin',
                  scrollbarColor: '#10b981 #f3f4f6'
                }}
              >
                <div className="space-y-1 sm:space-y-2 py-2 sm:py-3" style={{ minHeight: '300px' }}>
                  {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={cn(
                      "flex items-start space-x-2 sm:space-x-3 p-2 sm:p-3 rounded-lg cursor-pointer transition-all duration-200 hover:bg-muted/50 group",
                      !notification.isRead && "bg-emerald-50/50 border-l-2 border-emerald-500"
                    )}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div className={cn(
                      "flex-shrink-0 mt-0.5",
                      getNotificationColor(notification.type)
                    )}>
                      {getNotificationIcon(notification.type, notification.category)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <p className={cn(
                          "text-xs sm:text-sm font-medium leading-tight",
                          !notification.isRead && "font-semibold"
                        )}>
                          {notification.title}
                        </p>
                        <div className="flex items-center space-x-1 ml-1 sm:ml-2">
                          {!notification.isRead && (
                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-emerald-500 rounded-full flex-shrink-0" />
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 sm:h-6 sm:w-6 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                            onClick={(e) => {
                              e.stopPropagation()
                              onDelete(notification.id)
                            }}
                          >
                            <X className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                          </Button>
                        </div>
                      </div>
                      
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                        {notification.message}
                      </p>
                      
                      <div className="flex items-center justify-between mt-1 sm:mt-2">
                        <span className="text-xs text-muted-foreground">
                          {notification.timestamp}
                        </span>
                        <Badge 
                          variant="outline" 
                          className="text-xs capitalize flex-shrink-0"
                        >
                          {notification.category}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  ))}
                </div>
              </div>
              
              {/* Scroll indicators and controls */}
              {notifications.length > 4 && (
                <>
                  {/* Scroll to top button */}
                  {scrollPosition > 100 && (
                    <button
                      onClick={scrollToTop}
                      className="absolute top-2 right-2 bg-emerald-500 hover:bg-emerald-600 text-white p-2 rounded-full shadow-lg transition-all duration-200 z-10"
                      title="Scroll to top"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                      </svg>
                    </button>
                  )}
                  
                  {/* Scroll indicator - always show when more than 4 notifications */}
                  <button
                    onClick={() => {
                      if (scrollAreaRef.current) {
                        scrollAreaRef.current.scrollBy({
                          top: 100,
                          behavior: 'smooth'
                        })
                      }
                    }}
                    className="absolute bottom-2 right-2 bg-emerald-500 hover:bg-emerald-600 text-white text-xs px-2 py-1 rounded-full shadow-lg animate-bounce transition-colors duration-200 cursor-pointer"
                  >
                    Scroll for more
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Hook for managing notifications
export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications)

  const markAsRead = (id: string) => {
    setNotifications(prev => 
      prev.map(notification => 
        notification.id === id 
          ? { ...notification, isRead: true }
          : notification
      )
    )
  }

  const markAllAsRead = () => {
    setNotifications(prev => 
      prev.map(notification => ({ ...notification, isRead: true }))
    )
  }

  const deleteNotification = (id: string) => {
    setNotifications(prev => 
      prev.filter(notification => notification.id !== id)
    )
  }

  const unreadCount = notifications.filter(n => !n.isRead).length

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
  }
}
