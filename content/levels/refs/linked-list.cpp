#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    Node* head = nullptr;
    Node* tail = nullptr;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        Node* p = new Node(x, nullptr);
        if (!head) head = tail = p;
        else { tail->next = p; tail = p; }
    }
    Node* prev = nullptr;
    Node* cur = head;
    while (cur) {
        Node* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    for (Node* p = prev; p; p = p->next) {
        if (p != prev) cout << ' ';
        cout << p->val;
    }
    cout << '\n';
    return 0;
}
