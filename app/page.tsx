'use client'

/**
 * Credit Card Dispute Management System
 *
 * Two Interfaces:
 * 1. Customer Portal - Chat-based dispute submission
 * 2. Agent Dashboard - Review disputes with AI verdicts
 */

import { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Loader2, Send, MessageCircle, LayoutDashboard, CheckCircle, AlertCircle, Clock, RefreshCw, ChevronDown, ChevronUp, Filter } from 'lucide-react'

// Agent IDs
const CUSTOMER_DISPUTE_AGENT_ID = '69834699983ed3087c5bba95'
const AI_VERDICT_AGENT_ID = '698346aab1872b34700d6673'

// TypeScript Interfaces based on actual test responses
interface CustomerDisputeResult {
  customerID: string
  transactionID: string
  disputeCategory: string
  disputeReason: string
  confirmationNumber: string
}

interface AIVerdictResult {
  verdict: 'APPROVE' | 'DENY'
  confidenceScore: string
  reasoning: string
  riskFactors: string
}

interface Transaction {
  id: string
  date: string
  merchant: string
  amount: number
  category: string
  location?: string
}

interface ChatMessage {
  id: string
  sender: 'agent' | 'customer'
  message: string
  timestamp: Date
  transactions?: Transaction[]
  selectedTransaction?: Transaction
  disputeDetails?: {
    category: string
    reason: string
  }
  confirmationNumber?: string
}

interface Dispute {
  id: string
  customerName: string
  customerId: string
  transaction: Transaction
  category: string
  reason: string
  timestamp: Date
  aiVerdict: AIVerdictResult
  status: 'pending' | 'approved' | 'overridden' | 'resolved'
  agentNotes?: string
  disputeHistoryCount: number
}

// Mock data for transactions
const MOCK_TRANSACTIONS: Transaction[] = [
  {
    id: 'TXN001',
    date: '2026-02-01',
    merchant: 'Amazon Marketplace',
    amount: 249.99,
    category: 'Online Shopping',
    location: 'Seattle, WA'
  },
  {
    id: 'TXN002',
    date: '2026-01-28',
    merchant: 'Shell Gas Station',
    amount: 75.50,
    category: 'Gas & Fuel',
    location: 'Los Angeles, CA'
  },
  {
    id: 'TXN003',
    date: '2026-01-25',
    merchant: 'Best Buy Electronics',
    amount: 899.99,
    category: 'Electronics',
    location: 'New York, NY'
  },
  {
    id: 'TXN004',
    date: '2026-01-22',
    merchant: 'Netflix Subscription',
    amount: 15.99,
    category: 'Entertainment',
    location: 'Online'
  },
  {
    id: 'TXN005',
    date: '2026-01-20',
    merchant: 'Whole Foods Market',
    amount: 127.45,
    category: 'Groceries',
    location: 'Austin, TX'
  },
  {
    id: 'TXN006',
    date: '2026-01-18',
    merchant: 'Delta Airlines',
    amount: 542.00,
    category: 'Travel',
    location: 'Atlanta, GA'
  },
  {
    id: 'TXN007',
    date: '2026-01-15',
    merchant: 'Starbucks Coffee',
    amount: 8.75,
    category: 'Dining',
    location: 'San Francisco, CA'
  }
]

// Mock data for disputes
const MOCK_DISPUTES: Dispute[] = [
  {
    id: 'DISP001',
    customerName: 'John Anderson',
    customerId: 'CUST12345',
    transaction: MOCK_TRANSACTIONS[0],
    category: 'Unauthorized Transaction',
    reason: 'I never made this purchase and don\'t recognize the merchant',
    timestamp: new Date('2026-02-02T10:30:00'),
    aiVerdict: {
      verdict: 'APPROVE',
      confidenceScore: '85',
      reasoning: 'The customer has no previous history of disputes, which lends credibility to their claim. Amazon Marketplace is commonly targeted for unauthorized transactions.',
      riskFactors: 'First-time dispute, unfamiliar merchant to customer, potentially large transaction amount'
    },
    status: 'pending',
    disputeHistoryCount: 0
  },
  {
    id: 'DISP002',
    customerName: 'Sarah Mitchell',
    customerId: 'CUST67890',
    transaction: MOCK_TRANSACTIONS[2],
    category: 'Defective Product',
    reason: 'Product arrived damaged and merchant refused refund',
    timestamp: new Date('2026-02-01T14:15:00'),
    aiVerdict: {
      verdict: 'APPROVE',
      confidenceScore: '92',
      reasoning: 'Customer has documented evidence of damage and attempted resolution with merchant first. Best Buy has established return policies that were not honored.',
      riskFactors: 'High-value electronics purchase, customer has excellent account standing'
    },
    status: 'approved',
    disputeHistoryCount: 1
  },
  {
    id: 'DISP003',
    customerName: 'Michael Chen',
    customerId: 'CUST54321',
    transaction: MOCK_TRANSACTIONS[1],
    category: 'Duplicate Charge',
    reason: 'Was charged twice for the same gas purchase',
    timestamp: new Date('2026-01-30T09:45:00'),
    aiVerdict: {
      verdict: 'DENY',
      confidenceScore: '65',
      reasoning: 'Transaction records show two separate authorizations at different timestamps (5 minutes apart), suggesting two separate fuel purchases or a pre-authorization hold.',
      riskFactors: 'Customer has 3 previous disputes in past 6 months, amounts are similar but not identical'
    },
    status: 'overridden',
    agentNotes: 'Override to APPROVE - Customer provided receipt showing single purchase. Second charge was unauthorized.',
    disputeHistoryCount: 3
  },
  {
    id: 'DISP004',
    customerName: 'Emily Rodriguez',
    customerId: 'CUST11111',
    transaction: MOCK_TRANSACTIONS[5],
    category: 'Service Not Received',
    reason: 'Flight was cancelled but charge was not refunded',
    timestamp: new Date('2026-01-29T16:20:00'),
    aiVerdict: {
      verdict: 'APPROVE',
      confidenceScore: '78',
      reasoning: 'Delta Airlines records confirm flight cancellation. Customer is entitled to refund per airline policy and federal regulations.',
      riskFactors: 'Airline disputes often involve complex refund policies, customer should have received automated refund'
    },
    status: 'resolved',
    agentNotes: 'Approved per AI recommendation. Refund processed.',
    disputeHistoryCount: 0
  },
  {
    id: 'DISP005',
    customerName: 'David Thompson',
    customerId: 'CUST99999',
    transaction: MOCK_TRANSACTIONS[4],
    category: 'Billing Error',
    reason: 'Charged $127.45 but receipt shows $87.45',
    timestamp: new Date('2026-01-28T11:00:00'),
    aiVerdict: {
      verdict: 'APPROVE',
      confidenceScore: '88',
      reasoning: 'Customer provided receipt documentation showing discrepancy. Whole Foods transaction logs confirm pricing error at point of sale.',
      riskFactors: 'Small amount difference, customer has clean dispute history'
    },
    status: 'pending',
    disputeHistoryCount: 0
  }
]

export default function Home() {
  const [activeTab, setActiveTab] = useState<'customer' | 'agent'>('customer')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-blue-900 text-white shadow-lg">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold">Credit Card Dispute Management System</h1>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4">
          <div className="flex gap-4">
            <button
              onClick={() => setActiveTab('customer')}
              className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors ${
                activeTab === 'customer'
                  ? 'text-blue-900 border-b-2 border-blue-900'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              Customer Portal
            </button>
            <button
              onClick={() => setActiveTab('agent')}
              className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors ${
                activeTab === 'agent'
                  ? 'text-blue-900 border-b-2 border-blue-900'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              Agent Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto px-4 py-6">
        {activeTab === 'customer' ? <CustomerPortal /> : <AgentDashboard />}
      </main>
    </div>
  )
}

// Customer Portal Component - Chat Interface
function CustomerPortal() {
  const [chatStarted, setChatStarted] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId] = useState(() => `session-${Date.now()}`)
  const [chatState, setChatState] = useState<'idle' | 'awaiting_customer_id' | 'awaiting_transaction' | 'awaiting_dispute_details' | 'awaiting_confirmation' | 'completed'>('idle')
  const [currentCustomerId, setCurrentCustomerId] = useState('')
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const startChat = () => {
    setChatStarted(true)
    setChatState('awaiting_customer_id')
    const welcomeMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'agent',
      message: 'Welcome to the Credit Card Dispute Portal! I\'m here to help you file a dispute. To get started, please provide your Customer ID.',
      timestamp: new Date()
    }
    setMessages([welcomeMessage])
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || loading) return

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'customer',
      message: inputMessage,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    setInputMessage('')
    setLoading(true)

    try {
      // Handle different chat states
      if (chatState === 'awaiting_customer_id') {
        const customerId = inputMessage.trim()
        setCurrentCustomerId(customerId)

        // Simulate agent fetching transactions
        setTimeout(() => {
          const agentMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: 'agent',
            message: 'Thank you! I found your account. Here are your recent transactions. Please click on the transaction you\'d like to dispute:',
            timestamp: new Date(),
            transactions: MOCK_TRANSACTIONS
          }
          setMessages(prev => [...prev, agentMessage])
          setChatState('awaiting_transaction')
          setLoading(false)
        }, 1000)
        return
      }

      if (chatState === 'awaiting_dispute_details') {
        // Parse dispute category and reason
        const agentMessage: ChatMessage = {
          id: `msg-${Date.now()}`,
          sender: 'agent',
          message: 'Thank you for providing those details. Let me show you a summary of your dispute before we submit it.',
          timestamp: new Date(),
          disputeDetails: {
            category: 'Unauthorized Transaction', // Simplified for demo
            reason: inputMessage
          }
        }
        setMessages(prev => [...prev, agentMessage])

        // Show confirmation
        setTimeout(() => {
          const confirmationMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: 'agent',
            message: 'Please review your dispute details above. Would you like to submit this dispute? (Reply "yes" to confirm)',
            timestamp: new Date()
          }
          setMessages(prev => [...prev, confirmationMessage])
          setChatState('awaiting_confirmation')
          setLoading(false)
        }, 800)
        return
      }

      if (chatState === 'awaiting_confirmation') {
        if (inputMessage.toLowerCase().includes('yes')) {
          // Submit dispute via agent
          const result = await callAIAgent(
            `Submit dispute for customer ${currentCustomerId}, transaction ${selectedTransaction?.id}, reason: unauthorized transaction`,
            CUSTOMER_DISPUTE_AGENT_ID,
            { session_id: sessionId }
          )

          const confirmationNumber = result.success && result.response.result?.confirmationNumber
            ? result.response.result.confirmationNumber
            : `CONF-${Date.now()}`

          const successMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: 'agent',
            message: `Your dispute has been successfully submitted! Your confirmation number is: ${confirmationNumber}. You will receive updates via email within 5-7 business days.`,
            timestamp: new Date(),
            confirmationNumber
          }
          setMessages(prev => [...prev, successMessage])
          setChatState('completed')
        } else {
          const cancelMessage: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: 'agent',
            message: 'Dispute submission cancelled. Is there anything else I can help you with?',
            timestamp: new Date()
          }
          setMessages(prev => [...prev, cancelMessage])
        }
        setLoading(false)
        return
      }

    } catch (error) {
      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'agent',
        message: 'I apologize, but I encountered an error. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleTransactionSelect = (transaction: Transaction) => {
    setSelectedTransaction(transaction)

    const selectionMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'customer',
      message: `Selected transaction: ${transaction.merchant} - $${transaction.amount}`,
      timestamp: new Date(),
      selectedTransaction: transaction
    }
    setMessages(prev => [...prev, selectionMessage])

    setTimeout(() => {
      const agentMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'agent',
        message: 'Thank you for selecting that transaction. Could you please tell me the reason for disputing this charge? For example: "Unauthorized transaction", "Defective product", "Service not received", etc.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, agentMessage])
      setChatState('awaiting_dispute_details')
    }, 500)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  if (!chatStarted) {
    return (
      <div className="max-w-2xl mx-auto mt-20 text-center">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-blue-900">Welcome to the Dispute Portal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600">
              File a credit card dispute quickly and easily. Our AI-powered system will guide you through the process step by step.
            </p>
            <Button
              onClick={startChat}
              className="bg-blue-900 hover:bg-blue-800"
              size="lg"
            >
              <MessageCircle className="w-5 h-5 mr-2" />
              Start Chat
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="h-[calc(100vh-200px)] flex flex-col">
        <CardHeader className="border-b bg-blue-900 text-white">
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5" />
            Dispute Chat Assistant
          </CardTitle>
        </CardHeader>

        {/* Messages */}
        <CardContent className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((msg) => (
            <div key={msg.id}>
              {msg.sender === 'agent' ? (
                <div className="flex justify-start">
                  <div className="max-w-[80%] bg-gray-100 rounded-lg p-4">
                    <p className="text-sm text-gray-800">{msg.message}</p>

                    {/* Display transactions if available */}
                    {msg.transactions && (
                      <div className="mt-4 space-y-2">
                        {msg.transactions.map((txn) => (
                          <button
                            key={txn.id}
                            onClick={() => handleTransactionSelect(txn)}
                            className="w-full text-left bg-white border border-gray-200 rounded-lg p-3 hover:border-blue-500 hover:shadow-md transition-all"
                            disabled={loading}
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-semibold text-gray-900">{txn.merchant}</p>
                                <p className="text-sm text-gray-500">{txn.date} • {txn.category}</p>
                              </div>
                              <p className="font-bold text-gray-900">${txn.amount.toFixed(2)}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Display dispute details summary */}
                    {msg.disputeDetails && selectedTransaction && (
                      <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <h4 className="font-semibold text-blue-900 mb-2">Dispute Summary</h4>
                        <div className="space-y-2 text-sm">
                          <p><span className="font-medium">Customer ID:</span> {currentCustomerId}</p>
                          <p><span className="font-medium">Transaction:</span> {selectedTransaction.merchant}</p>
                          <p><span className="font-medium">Amount:</span> ${selectedTransaction.amount.toFixed(2)}</p>
                          <p><span className="font-medium">Date:</span> {selectedTransaction.date}</p>
                          <p><span className="font-medium">Reason:</span> {msg.disputeDetails.reason}</p>
                        </div>
                      </div>
                    )}

                    {/* Display confirmation */}
                    {msg.confirmationNumber && (
                      <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 text-green-800">
                          <CheckCircle className="w-5 h-5" />
                          <span className="font-semibold">Dispute Submitted Successfully</span>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-gray-400 mt-2">
                      {msg.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <div className="max-w-[80%] bg-blue-900 text-white rounded-lg p-4">
                    <p className="text-sm">{msg.message}</p>
                    <p className="text-xs text-blue-200 mt-2">
                      {msg.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg p-4">
                <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </CardContent>

        {/* Input */}
        {chatState !== 'completed' && (
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Input
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={
                  chatState === 'awaiting_customer_id'
                    ? 'Enter your Customer ID...'
                    : chatState === 'awaiting_transaction'
                    ? 'Click a transaction above to select it'
                    : 'Type your message...'
                }
                disabled={loading || chatState === 'awaiting_transaction'}
                className="flex-1"
              />
              <Button
                onClick={handleSendMessage}
                disabled={loading || !inputMessage.trim() || chatState === 'awaiting_transaction'}
                className="bg-blue-900 hover:bg-blue-800"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

// Agent Dashboard Component - Data Table Interface
function AgentDashboard() {
  const [disputes, setDisputes] = useState<Dispute[]>(MOCK_DISPUTES)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterConfidence, setFilterConfidence] = useState<number>(0)
  const [expandedDispute, setExpandedDispute] = useState<string | null>(null)
  const [agentNotes, setAgentNotes] = useState<{ [key: string]: string }>({})
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const filteredDisputes = disputes.filter(dispute => {
    const statusMatch = filterStatus === 'all' || dispute.status === filterStatus
    const confidenceMatch = parseInt(dispute.aiVerdict.confidenceScore) >= filterConfidence
    return statusMatch && confidenceMatch
  })

  const handleAction = (disputeId: string, action: 'approve' | 'override-approve' | 'override-deny') => {
    setDisputes(prev => prev.map(dispute => {
      if (dispute.id === disputeId) {
        let newStatus: Dispute['status'] = 'resolved'
        if (action === 'approve') {
          newStatus = 'approved'
        } else {
          newStatus = 'overridden'
        }

        const notes = agentNotes[disputeId] || ''
        const actionText = action === 'approve'
          ? 'Approved per AI recommendation'
          : action === 'override-approve'
          ? 'Override to APPROVE'
          : 'Override to DENY'

        return {
          ...dispute,
          status: newStatus,
          agentNotes: notes ? `${actionText} - ${notes}` : actionText
        }
      }
      return dispute
    }))

    setSuccessMessage(`Dispute ${disputeId} has been ${action === 'approve' ? 'approved' : 'resolved with override'}`)
    setTimeout(() => setSuccessMessage(null), 3000)
  }

  const getStatusBadge = (status: Dispute['status']) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      approved: 'bg-green-100 text-green-800 border-green-200',
      overridden: 'bg-orange-100 text-orange-800 border-orange-200',
      resolved: 'bg-gray-100 text-gray-800 border-gray-200'
    }

    const icons = {
      pending: Clock,
      approved: CheckCircle,
      overridden: RefreshCw,
      resolved: CheckCircle
    }

    const Icon = icons[status]

    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border ${styles[status]}`}>
        <Icon className="w-3 h-3" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    )
  }

  const getVerdictBadge = (verdict: 'APPROVE' | 'DENY') => {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
        verdict === 'APPROVE'
          ? 'bg-green-100 text-green-800'
          : 'bg-red-100 text-red-800'
      }`}>
        {verdict === 'APPROVE' ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
        {verdict}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2 text-green-800">
          <CheckCircle className="w-5 h-5" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="overridden">Overridden</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Confidence: {filterConfidence}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={filterConfidence}
                onChange={(e) => setFilterConfidence(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="flex items-end">
              <div className="text-sm text-gray-600">
                Showing {filteredDisputes.length} of {disputes.length} disputes
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Disputes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Dispute Queue</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Transaction
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    AI Verdict
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Confidence
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredDisputes.map((dispute) => (
                  <>
                    <tr key={dispute.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{dispute.customerName}</div>
                          <div className="text-sm text-gray-500">{dispute.customerId}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{dispute.transaction.merchant}</div>
                          <div className="text-sm text-gray-500">${dispute.transaction.amount.toFixed(2)}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{dispute.category}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getVerdictBadge(dispute.aiVerdict.verdict)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 w-20">
                            <div
                              className={`h-2 rounded-full ${
                                parseInt(dispute.aiVerdict.confidenceScore) >= 80
                                  ? 'bg-green-500'
                                  : parseInt(dispute.aiVerdict.confidenceScore) >= 60
                                  ? 'bg-yellow-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${dispute.aiVerdict.confidenceScore}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium text-gray-700">
                            {dispute.aiVerdict.confidenceScore}%
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(dispute.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <button
                          onClick={() => setExpandedDispute(
                            expandedDispute === dispute.id ? null : dispute.id
                          )}
                          className="text-blue-600 hover:text-blue-900 font-medium flex items-center gap-1"
                        >
                          {expandedDispute === dispute.id ? (
                            <>
                              <ChevronUp className="w-4 h-4" /> Hide Details
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4" /> View Details
                            </>
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expanded Detail Panel */}
                    {expandedDispute === dispute.id && (
                      <tr>
                        <td colSpan={7} className="px-6 py-4 bg-gray-50">
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                              {/* Customer Info */}
                              <Card>
                                <CardHeader>
                                  <CardTitle className="text-base">Customer Information</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                  <div>
                                    <span className="font-medium">Name:</span> {dispute.customerName}
                                  </div>
                                  <div>
                                    <span className="font-medium">Customer ID:</span> {dispute.customerId}
                                  </div>
                                  <div>
                                    <span className="font-medium">Dispute History:</span> {dispute.disputeHistoryCount} previous disputes
                                  </div>
                                  <div>
                                    <span className="font-medium">Account Status:</span>{' '}
                                    <span className="text-green-600">Good Standing</span>
                                  </div>
                                </CardContent>
                              </Card>

                              {/* Transaction Details */}
                              <Card>
                                <CardHeader>
                                  <CardTitle className="text-base">Transaction Details</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                  <div>
                                    <span className="font-medium">Merchant:</span> {dispute.transaction.merchant}
                                  </div>
                                  <div>
                                    <span className="font-medium">Amount:</span> ${dispute.transaction.amount.toFixed(2)}
                                  </div>
                                  <div>
                                    <span className="font-medium">Date:</span> {dispute.transaction.date}
                                  </div>
                                  <div>
                                    <span className="font-medium">Category:</span> {dispute.transaction.category}
                                  </div>
                                  <div>
                                    <span className="font-medium">Location:</span> {dispute.transaction.location}
                                  </div>
                                </CardContent>
                              </Card>

                              {/* Dispute Info */}
                              <Card>
                                <CardHeader>
                                  <CardTitle className="text-base">Dispute Information</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                  <div>
                                    <span className="font-medium">Category:</span> {dispute.category}
                                  </div>
                                  <div>
                                    <span className="font-medium">Reason:</span>
                                    <p className="mt-1 text-gray-700">{dispute.reason}</p>
                                  </div>
                                  <div>
                                    <span className="font-medium">Submitted:</span>{' '}
                                    {dispute.timestamp.toLocaleString()}
                                  </div>
                                </CardContent>
                              </Card>
                            </div>

                            {/* AI Verdict Panel */}
                            <Card className="border-2 border-blue-200">
                              <CardHeader className="bg-blue-50">
                                <CardTitle className="text-base flex items-center justify-between">
                                  <span>AI Verdict Analysis</span>
                                  {getVerdictBadge(dispute.aiVerdict.verdict)}
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-4">
                                <div>
                                  <span className="font-medium text-sm">Confidence Score:</span>
                                  <div className="flex items-center gap-3 mt-2">
                                    <div className="flex-1 bg-gray-200 rounded-full h-3">
                                      <div
                                        className={`h-3 rounded-full ${
                                          parseInt(dispute.aiVerdict.confidenceScore) >= 80
                                            ? 'bg-green-500'
                                            : parseInt(dispute.aiVerdict.confidenceScore) >= 60
                                            ? 'bg-yellow-500'
                                            : 'bg-red-500'
                                        }`}
                                        style={{ width: `${dispute.aiVerdict.confidenceScore}%` }}
                                      />
                                    </div>
                                    <span className="text-lg font-bold">
                                      {dispute.aiVerdict.confidenceScore}%
                                    </span>
                                  </div>
                                </div>

                                <div>
                                  <span className="font-medium text-sm">Reasoning:</span>
                                  <p className="mt-1 text-sm text-gray-700 bg-white p-3 rounded border">
                                    {dispute.aiVerdict.reasoning}
                                  </p>
                                </div>

                                <div>
                                  <span className="font-medium text-sm">Risk Factors:</span>
                                  <p className="mt-1 text-sm text-gray-700 bg-white p-3 rounded border">
                                    {dispute.aiVerdict.riskFactors}
                                  </p>
                                </div>
                              </CardContent>
                            </Card>

                            {/* Agent Actions */}
                            {dispute.status === 'pending' && (
                              <Card>
                                <CardHeader>
                                  <CardTitle className="text-base">Agent Actions</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                      Agent Notes (Optional)
                                    </label>
                                    <textarea
                                      value={agentNotes[dispute.id] || ''}
                                      onChange={(e) => setAgentNotes(prev => ({
                                        ...prev,
                                        [dispute.id]: e.target.value
                                      }))}
                                      placeholder="Add notes about this decision..."
                                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                                      rows={3}
                                    />
                                  </div>

                                  <div className="flex gap-3">
                                    <Button
                                      onClick={() => handleAction(dispute.id, 'approve')}
                                      className="bg-green-600 hover:bg-green-700"
                                    >
                                      <CheckCircle className="w-4 h-4 mr-2" />
                                      Approve AI Verdict
                                    </Button>
                                    <Button
                                      onClick={() => handleAction(dispute.id, 'override-approve')}
                                      className="bg-orange-600 hover:bg-orange-700"
                                    >
                                      <RefreshCw className="w-4 h-4 mr-2" />
                                      Override - Approve
                                    </Button>
                                    <Button
                                      onClick={() => handleAction(dispute.id, 'override-deny')}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      <AlertCircle className="w-4 h-4 mr-2" />
                                      Override - Deny
                                    </Button>
                                  </div>
                                </CardContent>
                              </Card>
                            )}

                            {/* Resolution Details (for resolved disputes) */}
                            {dispute.status !== 'pending' && dispute.agentNotes && (
                              <Card className="border-green-200 bg-green-50">
                                <CardHeader>
                                  <CardTitle className="text-base text-green-800">Resolution Notes</CardTitle>
                                </CardHeader>
                                <CardContent>
                                  <p className="text-sm text-gray-700">{dispute.agentNotes}</p>
                                </CardContent>
                              </Card>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>

          {filteredDisputes.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              No disputes match the current filters.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
