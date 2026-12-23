
'use client';

import { Bot, Loader2, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useFirebase, useUser } from '@/firebase';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { authenticatedFetch } from '@/lib/api';
import { useWorkspace } from '@/app/dashboard/workspace';
import { ScrollArea } from './ui/scroll-area';
import { collection, query, orderBy, limit, getDocs, addDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { FinKeepChat, UserProfile, Transaction } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useData } from '@/context/data-context';
import type { FinkeepBotInput, FinkeepBotOutput } from '@/ai/flows/finkeep-bot-flow';
import type { SummarizeSpendingHabitsOutput } from '@/ai/flows/summarize-spending-habits';


interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  options?: string[];
  timestamp?: any;
}

const initialMessage: Message = {
    id: 'initial-1',
    text: "Hello! I'm FinKeep Assistant, your AI financial assistant. I can help you with budgeting, investment ideas, and summarizing your spending. What can I do for you today?",
    sender: 'bot',
    options: [
      'Summarize my spending',
      'Suggest some investments',
      'Help me create a budget',
    ],
};


export function AssistantWidget() {
  const {f,month}=useWorkspace()
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isBotLoading, setIsBotLoading] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);

  const { user, isUserLoading } = useUser();
  const { firestore } = useFirebase();
  const { userData, isLoading: isDataLoading } = useData();

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  const displayName = user?.displayName || 'You';
  const displayImageUrl = user?.photoURL || '';

  const loadChatHistory = useCallback(async () => {
    if (!user || !firestore) return;
    
    setIsBotLoading(true);
    const chatsRef = collection(firestore, `users/${user.uid}/finkeepChats`);
    const q = query(chatsRef, orderBy('createdAt', 'desc'), limit(1));

    try {
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const latestChatDoc = querySnapshot.docs[0];
        const chatData = latestChatDoc.data() as FinKeepChat;
        const oneDay = 24 * 60 * 60 * 1000;

        if (chatData.createdAt && (new Date().getTime() - chatData.createdAt.toDate().getTime()) < oneDay) {
          setMessages(chatData.messages);
          setChatId(latestChatDoc.id);
        } else {
          // Start a new chat if the last one is too old
          setMessages([initialMessage]);
          setChatId(null);
        }
      } else {
        // No chats found, start with the initial message
        setMessages([initialMessage]);
        setChatId(null);
      }
    } catch (error) {
        console.error("Error loading chat history:", error);
        setMessages([initialMessage]); // Fallback to initial message on error
    } finally {
        setIsBotLoading(false);
    }
  }, [user, firestore]);

  useEffect(() => {
    if (isOpen && user) {
        loadChatHistory();
    }
  }, [isOpen, user, loadChatHistory]);


  useEffect(() => {
    if (scrollAreaRef.current) {
        setTimeout(() => {
            if (scrollAreaRef.current) {
                const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
                if (viewport) {
                    viewport.scrollTop = viewport.scrollHeight;
                }
            }
        }, 100);
    }
}, [messages]);

  const handleSendMessage = async (e: React.FormEvent, messageText?: string) => {
    e.preventDefault();
    const currentInput = messageText || input;
    if (!currentInput.trim() || !user || !firestore || !userData.userProfile) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: currentInput,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };
    
    // Optimistically update UI
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsBotLoading(true);

    try {
      let currentChatId = chatId;
      // Create a new chat session if one doesn't exist
      if (!currentChatId) {
        const newChatRef = await addDoc(collection(firestore, `users/${user.uid}/finkeepChats`), {
          userId: user.uid,
          createdAt: serverTimestamp(),
          messages: updatedMessages,
        });
        currentChatId = newChatRef.id;
        setChatId(currentChatId);
      } else {
        // Update existing chat session
        const chatDocRef = doc(firestore, `users/${user.uid}/finkeepChats`, currentChatId);
        await updateDoc(chatDocRef, { messages: updatedMessages });
      }

      // Call the bot AI
      const botInput: FinkeepBotInput = { 
        message: `${currentInput}\nVerified figures (${month}): ${JSON.stringify(f.stats)}. Scheduled cash forecasts (30/60/90 days): ${[30,60,90].map(f.forecast)}. Goals reserved: ${f.reserved}. Seven-day expenses: ${f.weekly.expenses}.`,
        userProfile: {...userData.userProfile,email:'',phoneNumber:null,id:''},
        transactions: f.rows.slice(0,100).map(t=>({...t,userId:'',id:''})),
      };

      const response = await authenticatedFetch('/api/genkit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ flow: 'finkeepBot', input: botInput }),
      });

      if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to get a response from the bot.');
      }

      const result: FinkeepBotOutput = await response.json();

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: result.response,
        sender: 'bot',
        timestamp: new Date().toISOString(),
      };
      
      const finalMessages = [...updatedMessages, botMessage];
      setMessages(finalMessages);

      // Save bot's response to Firestore
      const chatDocRef = doc(firestore, `users/${user.uid}/finkeepChats`, currentChatId);
      await updateDoc(chatDocRef, { messages: finalMessages });

    } catch (error) {
      console.error('Error handling message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Sorry, I encountered an error. Please try again.',
        sender: 'bot',
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsBotLoading(false);
    }
  };
  
  const handleOptionClick = async (option: string) => {
    if (option === 'Summarize my spending') {
        if (!userData.userProfile || !userData.transactions) {
            console.error("User data not available for summary.");
            return;
        }

        const userMessage: Message = {
            id: Date.now().toString(),
            text: option,
            sender: 'user',
            timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, userMessage]);
        setIsBotLoading(true);
        
        let message = '';
        let error = '';

        try {
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            const monthlyTransactions = f.rows;

            const categoryExpenses: Record<string, number> = {};
            let totalExpenses = 0;

            monthlyTransactions.forEach(transaction => {
                if (transaction.type === 'Expense') {
                    totalExpenses += transaction.amount;
                    if (categoryExpenses[transaction.category]) {
                        categoryExpenses[transaction.category] += transaction.amount;
                    } else {
                        categoryExpenses[transaction.category] = transaction.amount;
                    }
                }
            });

            const input = {
                monthlyIncome: f.stats.income,
                period: month,
                totalExpenses,
                categoryExpenses,
            };

            const response = await authenticatedFetch('/api/genkit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ flow: 'summarizeSpendingHabits', input }),
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to get spending summary.');
            }
    
            const result: SummarizeSpendingHabitsOutput = await response.json();
            message = result.spendingSummary;
        } catch (e: any) {
            console.error("Error summarizing spending:", e);
            error = e.message || "Failed to get spending summary.";
        }


        const botMessage: Message = {
            id: (Date.now() + 1).toString(),
            text: error || message || "I couldn't generate a summary.",
            sender: 'bot',
            timestamp: new Date().toISOString(),
        };

        setMessages(prev => [...prev, botMessage]);
        setIsBotLoading(false);

    } else {
        const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
        handleSendMessage(fakeEvent, option);
    }
  };


  return (
    <>
      <div
        className={cn(
          'no-print md:fixed bottom-4 right-4 z-40',
          isOpen && 'invisible'
        )}
      >
        <Button
          size="icon"
          className="rounded-full w-9 h-9 md:w-14 md:h-14 shadow-lg"
          aria-label="Open FinKeep AI"
          onClick={() => setIsOpen(true)}
          disabled={isUserLoading}
        >
          <Bot className="w-6 h-6" />
        </Button>
      </div>

      <div
        className={cn(
          'no-print fixed bottom-20 md:bottom-4 right-2 md:right-4 z-40 w-[calc(100%-1rem)] max-w-sm transition-all duration-300 ease-in-out',
          isOpen
            ? 'opacity-100 translate-x-0'
            : 'invisible opacity-0 translate-x-full pointer-events-none'
        )}
      >
        <Card className="flex flex-col h-[min(600px,75dvh)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <Bot className="w-6 h-6" />
              <CardTitle className="text-lg">FinKeep Assistant</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            <ScrollArea className="h-full" ref={scrollAreaRef}>
              <div className="p-6 space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      'flex flex-col gap-2',
                       message.sender === 'user' ? 'items-end' : 'items-start'
                    )}
                  >
                    <div className={cn('flex items-start gap-3', message.sender === 'user' && 'justify-end')}>
                        {message.sender === 'bot' && (
                        <Avatar className="w-8 h-8">
                            <AvatarFallback>
                            <Bot className="w-5 h-5" />
                            </AvatarFallback>
                        </Avatar>
                        )}
                        <div
                        className={cn(
                            'p-3 rounded-lg max-w-[85%] whitespace-pre-wrap',
                            message.sender === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        )}
                        >
                        <p className="text-sm">{message.text}</p>
                        </div>
                        {message.sender === 'user' && (
                        <Avatar className="w-8 h-8">
                                <AvatarImage src={displayImageUrl} alt={displayName} />
                                <AvatarFallback>{displayName.charAt(0)}</AvatarFallback>
                            </Avatar>
                        )}
                    </div>
                    {message.options && (
                        <div className="flex flex-wrap gap-2 ml-12">
                            {message.options.map((option, index) => (
                                <Button key={index} variant="outline" size="sm" onClick={() => handleOptionClick(option)}>
                                    {option}
                                </Button>
                            ))}
                        </div>
                    )}
                  </div>
                ))}
                {isBotLoading && (
                   <div className="flex items-start gap-3">
                        <Avatar className="w-8 h-8">
                            <AvatarFallback>
                                <Bot className="w-5 h-5" />
                            </AvatarFallback>
                        </Avatar>
                        <div className="p-3 rounded-lg bg-muted">
                            <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                    </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
          <CardFooter>
            <form
              onSubmit={handleSendMessage}
              className="flex items-center w-full gap-2"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask FinKeep..."
                disabled={isBotLoading || isDataLoading}
              />
              <Button type="submit" size="icon" disabled={isBotLoading || isDataLoading || !input.trim()}>
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
